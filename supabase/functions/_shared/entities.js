// Entity layer over supabase-js with the same calls the app used with Base44:
//   Entity.list(sort?, limit?, skip?)
//   Entity.filter(query, sort?, limit?, skip?)   query: {field: value | {$gte,$gt,$lte,$lt,$ne,$in,$nin}}
//   Entity.get(id) / create(data) / bulkCreate(rows) / update(id, data) / delete(id) / count(query)
//   Entity.subscribe(callback)                    (realtime; browser only)
// Shared by the browser app (src/api/waldoClient.js) and the edge functions.
import { SCHEMA } from './schema.js';

const PAGE = 1000;

function parseSort(sort) {
  if (!sort) return null;
  const desc = sort.startsWith('-');
  return { column: desc ? sort.slice(1) : sort, ascending: !desc };
}

// Keeps only real columns (unknown keys are dropped, as Base44 did for
// fields outside the schema) and turns '' into null for dates and numbers.
function clean(entity, data) {
  const cols = SCHEMA[entity].columns;
  const out = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (!(key in cols) || key === 'auth_id') continue;
    const kind = cols[key];
    out[key] = value === '' && (kind === 'date' || kind === 'number' || kind === 'timestamp') ? null : value;
  }
  return out;
}

function applyQuery(entity, builder, query) {
  const cols = SCHEMA[entity].columns;
  for (const [key, cond] of Object.entries(query || {})) {
    // A field that isn't a column can never match (no stored value).
    if (!(key in cols)) return null;
    if (cond !== null && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, value] of Object.entries(cond)) {
        switch (op) {
          case '$gte': builder = builder.gte(key, value); break;
          case '$gt': builder = builder.gt(key, value); break;
          case '$lte': builder = builder.lte(key, value); break;
          case '$lt': builder = builder.lt(key, value); break;
          case '$ne': builder = value === null ? builder.not(key, 'is', null) : builder.neq(key, value); break;
          case '$in': if (!value.length) return null; builder = builder.in(key, value); break;
          case '$nin': if (value.length) builder = builder.not(key, 'in', `(${value.map((v) => JSON.stringify(v)).join(',')})`); break;
          default: throw new Error(`Unsupported filter operator ${op} on ${entity}.${key}`);
        }
      }
    } else if (cond === null || cond === undefined) {
      builder = builder.is(key, null);
    } else {
      builder = builder.eq(key, cond);
    }
  }
  return builder;
}

function fail(error, entity, action) {
  const err = new Error(error.message || `${entity}.${action} failed`);
  err.status = error.status || error.code;
  err.response = { data: { error: err.message }, status: err.status };
  err.details = error;
  throw err;
}

function makeEntity(supabase, entity) {
  const { table } = SCHEMA[entity];

  async function select(query, sort, limit, skip = 0) {
    const order = parseSort(sort);
    const results = [];
    let offset = skip || 0;
    const wanted = limit ?? Infinity;
    while (results.length < wanted) {
      const size = Math.min(PAGE, wanted - results.length);
      let builder = supabase.from(table).select('*');
      builder = applyQuery(entity, builder, query);
      if (builder === null) return [];
      // Base44 (Mongo-style) ordering: empty values sort lowest.
      if (order) builder = builder.order(order.column, { ascending: order.ascending, nullsFirst: order.ascending });
      builder = builder.order('id', { ascending: true }).range(offset, offset + size - 1);
      const { data, error } = await builder;
      if (error) fail(error, entity, 'filter');
      results.push(...data);
      if (data.length < size) break;
      offset += size;
    }
    return results;
  }

  return {
    list: (sort, limit, skip) => select(null, sort, limit, skip),
    filter: (query, sort, limit, skip) => select(query, sort, limit, skip),
    async get(id) {
      const rows = await select({ id }, null, 1);
      if (!rows.length) fail({ message: `${entity} ${id} not found`, status: 404 }, entity, 'get');
      return rows[0];
    },
    async create(data) {
      const { data: row, error } = await supabase.from(table).insert(clean(entity, data), { defaultToNull: false }).select().single();
      if (error) fail(error, entity, 'create');
      return row;
    },
    async bulkCreate(rows) {
      if (!rows?.length) return [];
      const { data, error } = await supabase.from(table).insert(rows.map((r) => clean(entity, r)), { defaultToNull: false }).select();
      if (error) fail(error, entity, 'bulkCreate');
      return data;
    },
    async update(id, data) {
      const { data: row, error } = await supabase.from(table).update(clean(entity, data)).eq('id', id).select().maybeSingle();
      if (error) fail(error, entity, 'update');
      if (!row) fail({ message: `${entity} ${id} not found or not yours`, status: 404 }, entity, 'update');
      return row;
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) fail(error, entity, 'delete');
      return { success: true };
    },
    async count(query) {
      let builder = supabase.from(table).select('id', { count: 'exact', head: true });
      builder = applyQuery(entity, builder, query);
      if (builder === null) return 0;
      const { count, error } = await builder;
      if (error) fail(error, entity, 'count');
      return count ?? 0;
    },
    subscribe(callback) {
      const channel = supabase
        .channel(`${table}-${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
          const type = payload.eventType === 'INSERT' ? 'create' : payload.eventType === 'UPDATE' ? 'update' : 'delete';
          callback({ type, id: (payload.new || payload.old)?.id, data: payload.new, old_data: payload.old });
        })
        .subscribe();
      return () => supabase.removeChannel(channel);
    },
  };
}

export function createEntities(supabase) {
  return Object.fromEntries(Object.keys(SCHEMA).map((name) => [name, makeEntity(supabase, name)]));
}
