import { createElement, Fragment } from 'react';
import { t } from './i18n';

// Puts elements into a translated sentence: rich(t('Read the <0>terms</0>.'), [<a href="/terms" />]).
// <0/> places an element that has no text of its own.
export function rich(text, elements) {
  const parse = (str) => {
    const out = [];
    const tag = /<(\d+)\/>|<(\d+)>([\s\S]*?)<\/\2>/g;
    let last = 0;
    for (let m = tag.exec(str); m; m = tag.exec(str)) {
      if (m.index > last) out.push(str.slice(last, m.index));
      const el = elements[m[1] ?? m[2]];
      const children = m[2] === undefined ? el.props.children : parse(m[3]);
      out.push(createElement(el.type, { ...el.props, key: m.index }, children));
      last = tag.lastIndex;
    }
    if (last < str.length) out.push(str.slice(last));
    return out;
  };
  return createElement(Fragment, null, ...parse(text));
}

// t() for a sentence with elements in it.
export const tx = (text, vars, elements) => rich(t(text, vars), elements);
