-- Apply AFTER rcg_administration_intake.sql.
-- Avisa al navegador, en tiempo real, que la persona tiene una notificación nueva.
-- Usa Supabase Realtime Broadcast en un canal privado por usuario ("rcg-notifications:<user_id>").
-- El mensaje solo lleva el id del aviso: el contenido se sigue leyendo con get_my_notifications().
-- Sin esta migración la aplicación sigue funcionando: consulta los avisos cada 60 s y al volver a la pestaña.
begin;

create or replace function rcg_private.broadcast_admin_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(
    jsonb_build_object('id', new.id),
    'notification',
    'rcg-notifications:' || new.user_id::text,
    true
  );
  return null;
exception when others then
  -- Un fallo de Realtime nunca debe impedir registrar la notificación.
  return null;
end $$;

revoke all on function rcg_private.broadcast_admin_notification() from public, anon, authenticated;

drop trigger if exists admin_notifications_broadcast on rcg_private.admin_notifications;
create trigger admin_notifications_broadcast
after insert on rcg_private.admin_notifications
for each row execute function rcg_private.broadcast_admin_notification();

-- Cada persona autenticada solo puede escuchar su propio canal de avisos.
drop policy if exists rcg_notifications_receive on realtime.messages;
create policy rcg_notifications_receive on realtime.messages for select
to authenticated using (
  realtime.messages.extension = 'broadcast'
  and (select realtime.topic()) = 'rcg-notifications:' || (select auth.uid())::text
);

commit;
