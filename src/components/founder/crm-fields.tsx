import type { CrmRecord } from '@/lib/server/db';
import { Field, inputCls } from './ui';

export const CRM_CAT_LABEL: Record<CrmRecord['category'], string> = { operator: 'Şarj operatörü', yatirimci: 'Yatırımcı', isortagi: 'İş ortağı', tedarikci: 'Tedarikçi', kurumsal: 'Kurumsal müşteri / filo', basin: 'Basın', diger: 'Diğer' };
export const CRM_STATUS_LABEL: Record<CrmRecord['status'], string> = { yeni: 'Yeni', gorusuluyor: 'Görüşülüyor', teklif: 'Teklif aşamasında', beklemede: 'Beklemede', kabul: 'Kabul edildi', ret: 'Reddedildi' };

/** CRM kayıt alanları (oluşturma ve düzenleme formlarında ortak). Notlar sunucuda şifrelenebilir. */
export function CrmFields({ c }: { c?: Partial<CrmRecord> & { notesPlain?: string } }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="Firma / kurum adı *"><input name="company" required minLength={2} maxLength={120} defaultValue={c?.company} className={inputCls} /></Field>
      <Field label="Yetkili kişi"><input name="contactName" maxLength={80} defaultValue={c?.contactName} className={inputCls} /></Field>
      <Field label="E-posta"><input name="email" type="email" maxLength={160} defaultValue={c?.email} className={inputCls} /></Field>
      <Field label="Telefon"><input name="phone" type="tel" maxLength={30} defaultValue={c?.phone} className={inputCls} /></Field>
      <Field label="Kategori *"><select name="category" defaultValue={c?.category ?? 'operator'} className={inputCls}>{Object.entries(CRM_CAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Durum"><select name="status" defaultValue={c?.status ?? 'yeni'} className={inputCls}>{Object.entries(CRM_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      <Field label="Görüşme konusu" className="md:col-span-2"><input name="subject" maxLength={200} defaultValue={c?.subject} className={inputCls} /></Field>
      <Field label="Teklif / talep özeti" className="md:col-span-2"><textarea name="offer" maxLength={2000} rows={3} defaultValue={c?.offer} className={`${inputCls} py-2`} /></Field>
      <Field label="Takip tarihi"><input name="followUpAt" type="date" defaultValue={c?.followUpAt?.slice(0, 10)} className={inputCls} /></Field>
      <Field label="Özel notlar" hint="Yalnızca kurucu görür. NARJ_DATA_KEY tanımlıysa şifreli saklanır." className="md:col-span-2"><textarea name="notes" maxLength={4000} rows={4} defaultValue={c?.notesPlain} className={`${inputCls} py-2`} /></Field>
    </div>
  );
}
