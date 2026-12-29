-- Tiempo real de documentos: cualquier alta, reemplazo, edición o borrado de una fila con archivos avisa por NOTIFY.
-- Lo reparten por WebSocket los servidores de CNP y de PERITUS (la base se comparte). El aviso solo lleva identificadores.
BEGIN;

-- SECURITY DEFINER: PERITUS escribe con otro usuario de la base; avisar no puede depender de sus permisos.
CREATE OR REPLACE FUNCTION notificar_documento() RETURNS trigger LANGUAGE plpgsql
  SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  r jsonb := to_jsonb(COALESCE(NEW, OLD));
  caso text := CASE WHEN TG_TABLE_NAME = 'cases' THEN r->>'id' ELSE r->>'case_id' END;
BEGIN
  IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - 'updated_at') = (to_jsonb(OLD) - 'updated_at') THEN
    RETURN NULL;
  END IF;
  IF TG_TABLE_NAME = 'deliverable_attachment' THEN
    SELECT d.case_id INTO caso FROM deliverable d WHERE d.id = r->>'deliverable_id';
  END IF;
  PERFORM pg_notify('cnp_documentos', json_build_object(
    't', TG_TABLE_NAME, 'op', TG_OP, 'id', r->>'id', 'caso', caso,
    'experto', r->>'expert_id', 'lead', r->>'lead_id', 'cliente', r->>'client_id')::text);
  RETURN NULL;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['case_document', 'case_investigation', 'commission', 'company_document', 'deliverable',
    'deliverable_attachment', 'document_request', 'expert', 'expert_certification_file', 'payment', 'quote',
    'registro_peritus', 'whatsapp_lead_document', 'work_plan_activity'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS notificar_documento_trg ON %I', t);
    EXECUTE format('CREATE TRIGGER notificar_documento_trg AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION notificar_documento()', t);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS notificar_documento_trg ON cases;
CREATE TRIGGER notificar_documento_trg AFTER UPDATE OF dictamen_annex_url ON cases
  FOR EACH ROW WHEN (OLD.dictamen_annex_url IS DISTINCT FROM NEW.dictamen_annex_url) EXECUTE FUNCTION notificar_documento();

COMMIT;
