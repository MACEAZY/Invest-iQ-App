-- harden_helpers
alter function public._genius_json(public.genius_rounds) set search_path = public;
alter function public._today() set search_path = public;
-- Not used by the app until practice questions move to the server.
revoke execute on function public.submit_practice_answer(uuid, smallint) from authenticated;
