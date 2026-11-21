/** 내 QR: 친구가 폰 카메라로 찍으면 /add/내아이디 가 열리고 바로 팔로우할 수 있다 */
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function friendLink(loginId: string) {
  return `${window.location.origin}/add/${encodeURIComponent(loginId)}`;
}

export function MyQrCard({ loginId }: { loginId: string }) {
  const [open, setOpen] = useState(false);
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = friendLink(loginId);

  useEffect(() => {
    if (!open || svg) return;
    QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then(setSvg)
      .catch(() => setSvg(null));
  }, [open, link, svg]);

  const share = async () => {
    const data = { title: 'MOIT 친구 추가', text: 'MOIT에서 나를 팔로우해 줘', url: link };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch {
        /* 취소 → 복사로 */
      }
    }
    await navigator.clipboard?.writeText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'QR 닫기' : '내 QR 보기'}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => void share()}>
          {copied ? '링크 복사됨' : '친구 추가 링크 보내기'}
        </button>
      </div>
      {open && (
        <div className="qr-box">
          {svg ? <div className="qr-img" role="img" aria-label="내 친구 추가 QR" dangerouslySetInnerHTML={{ __html: svg }} /> : <p className="hint">QR 만드는 중…</p>}
          <p className="hint">친구가 폰 카메라로 찍으면 나를 바로 팔로우할 수 있어요</p>
        </div>
      )}
    </div>
  );
}
