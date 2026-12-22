import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface CertificateQrCodeProps {
  value: string;
  size?: number;
}

export function CertificateQrCode({ value, size = 112 }: CertificateQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#142B4A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-[10px] text-[#64748B] text-center p-2"
      >
        QR लोड हुँदैछ...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={`प्रमाणपत्र प्रमाणीकरण QR कोड (${value})`}
      className="rounded-lg border border-[#CBD5E1] bg-white p-1"
    />
  );
}
