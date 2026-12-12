import Link from 'next/link';

/**
 * Veri sorumlusu ve iletişim bilgileri (KVKK m.10, Google Play gizlilik politikası şartı).
 * Kişisel bilgiler depoya yazılmaz; Render ortam değişkenlerinden okunur:
 *   NARJ_CONTROLLER_NAME     — ad soyad veya şirket unvanı
 *   NARJ_CONTROLLER_ADDRESS  — tebligat adresi
 *   NARJ_CONTACT_EMAIL       — herkese açık iletişim / başvuru e-postası
 */
export function controllerInfo() {
  const clean = (v?: string) => (v ?? '').trim().slice(0, 300) || null;
  return {
    name: clean(process.env.NARJ_CONTROLLER_NAME),
    address: clean(process.env.NARJ_CONTROLLER_ADDRESS),
    email: clean(process.env.NARJ_CONTACT_EMAIL),
  };
}

export function ControllerBlock() {
  const c = controllerInfo();
  return (
    <>
      <h2>Veri sorumlusu ve iletişim</h2>
      <ul>
        <li>Veri sorumlusu: {c.name ?? 'NARJ (bilgi güncelleniyor)'}</li>
        {c.address && <li>Adres: {c.address}</li>}
        <li>
          Başvuru ve iletişim:{' '}
          {c.email ? <a className="inline-flex min-h-11 items-center text-neon underline" href={`mailto:${c.email}`}>{c.email}</a> : <Link className="inline-flex min-h-11 items-center text-neon underline" href="/iletisim">iletişim sayfası</Link>}
        </li>
      </ul>
    </>
  );
}
