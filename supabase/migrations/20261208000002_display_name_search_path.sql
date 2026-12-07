-- Pin waldo_display_name's search_path (Supabase security advisor:
-- function_search_path_mutable).
alter function public.waldo_display_name(public.users) set search_path = public;
