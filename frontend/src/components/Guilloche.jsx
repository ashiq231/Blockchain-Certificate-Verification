// Rosette of rotated ellipses — the fine security pattern printed on certificates.
const paths = (() => {
  const out = [];
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    out.push(`<ellipse cx="200" cy="200" rx="190" ry="72" transform="rotate(${((a * 180) / Math.PI).toFixed(2)} 200 200)"/>`);
  }
  for (let r = 40; r <= 190; r += 30) out.push(`<circle cx="200" cy="200" r="${r}"/>`);
  return out.join("");
})();

export default function Guilloche({ className = "guilloche" }) {
  return (
    <svg className={className} viewBox="0 0 400 400" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="0.7"
      dangerouslySetInnerHTML={{ __html: paths }} />
  );
}
