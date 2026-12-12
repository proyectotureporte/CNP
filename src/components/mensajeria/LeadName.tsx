import { leadDisplayName, shortLeadName, type InboxLead } from './helpers';
import s from './mensajeria.module.css';

/** Nombre completo del lead; en pantallas pequeñas solo nombre y primer apellido. */
export function LeadName({ lead }: { lead: Pick<InboxLead, 'name' | 'phone'> }) {
  const full = leadDisplayName(lead);
  const hasName = Boolean(lead.name?.trim());
  return (
    <>
      <span className={hasName ? s.nameFull : undefined}>{full}</span>
      {hasName && <span className={s.nameShort}>{shortLeadName(full)}</span>}
    </>
  );
}
