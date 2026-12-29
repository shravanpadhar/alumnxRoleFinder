import { ImageResponse } from 'next/og';

export const alt = 'alumnxRoleFinder. Ask about Alumnx. Find the role that fits your resume.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(120deg, #fff4ea, #fde7d6 60%, #f9b58c)', color: '#0b1b45' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, fontSize: 44, fontWeight: 700 }}>
          <svg width="84" height="84" viewBox="0 0 32 32"><path d="M6 3h20a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H14l-8 6v-6a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z" fill="#f36b22" /><path d="M8 17c4 0 4-7 8-7h4" fill="none" stroke="#0b1b45" strokeWidth="2.6" strokeLinecap="round" /><circle cx="23" cy="10" r="2.8" fill="#0b1b45" /></svg>
          alumnxRoleFinder
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 76, fontWeight: 700, lineHeight: 1.12 }}><span>Ask about Alumnx.</span><span>Find the role that fits your resume.</span></div>
        <div style={{ display: 'flex', fontSize: 28 }}>Independent project for the Alumnx AI FDE Talent Hunt</div>
      </div>
    ),
    size,
  );
}
