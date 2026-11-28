// The reporter's name and full phone number, with buttons to call or open WhatsApp.
export default function ContactReporter({ name, phone }) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  const intl = digits.length === 10 ? `91${digits}` : digits;
  const stop = (e) => e.stopPropagation();
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      {name && <span>👤 {name}</span>}
      <a href={`tel:+${intl}`} onClick={stop} className="font-medium text-blue-700 underline" title="Call the reporter">
        📞 {digits}
      </a>
      <a href={`https://wa.me/${intl}`} target="_blank" rel="noopener noreferrer" onClick={stop}
        className="rounded-md border border-green-300 px-2 py-0.5 text-green-700 hover:bg-green-50">
        WhatsApp
      </a>
    </span>
  );
}
