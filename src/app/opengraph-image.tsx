import { ImageResponse } from 'next/og';

export const alt = 'CollectIQ — B2B Overdue Invoice & Accounts Receivable Automation';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #090d16 0%, #0f172a 55%, #172554 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Üst Logo Satırı */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              fontWeight: 800,
              color: '#ffffff',
            }}
          >
            CQ
          </div>
          <span style={{ fontSize: '32px', fontWeight: 700, letterSpacing: '-0.5px' }}>
            CollectIQ
          </span>
        </div>

        {/* Ana Başlık ve Açıklama */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '920px' }}>
          <div
            style={{
              fontSize: '58px',
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: '-1.5px',
              color: '#f8fafc',
            }}
          >
            B2B Vadesi Geçen Fatura Takibi &amp; Kurumsal Tahsilat Hatırlatmaları
          </div>
          <div
            style={{
              fontSize: '26px',
              color: '#94a3b8',
              lineHeight: 1.4,
            }}
          >
            Türkçe ve İngilizce kurumsal ödeme hatırlatmalarını saniyeler içinde hazırlayın.
          </div>
        </div>

        {/* Alt Etiket */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(148, 163, 184, 0.2)',
            paddingTop: '28px',
            fontSize: '22px',
            color: '#60a5fa',
            fontWeight: 600,
          }}
        >
          <span>collectiq-pied.vercel.app</span>
          <span style={{ color: '#cbd5e1' }}>TR / EN · Accounts Receivable</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
