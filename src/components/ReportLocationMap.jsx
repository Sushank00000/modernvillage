// Embeds a map centred on the report's GPS point. Uses Google's keyless embed, so no API key.
export default function ReportLocationMap({ latitude, longitude, height = 220, label = 'Report location' }) {
  if (latitude == null || longitude == null) return null;
  const src = `https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted">
      <iframe
        title={label}
        src={src}
        width="100%"
        height={height}
        style={{ border: 0, display: 'block' }}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
