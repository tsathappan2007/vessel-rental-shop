import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function LocalQrCode({ value, alt = 'UPI QR Code', className = 'w-40 h-40' }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }

    QRCode.toDataURL(value, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) {
    return (
      <div className={`${className} rounded-lg bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-semibold`}>
        Generating QR...
      </div>
    );
  }

  return <img src={dataUrl} alt={alt} className={className} />;
}
