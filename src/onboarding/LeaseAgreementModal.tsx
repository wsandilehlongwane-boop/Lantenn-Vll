import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, FileText, PenLine, RotateCcw, X } from 'lucide-react';
import { formatZar } from '../foundation/navigation';
import { TenantLeaseDocumentState, TenantRegistrationRecord } from './types';

interface LeaseAgreementModalProps {
  record: TenantRegistrationRecord;
  residentName: string;
  residentEmail: string;
  residentPhone: string;
  leaseDocument: TenantLeaseDocumentState;
  mode: 'view' | 'sign';
  onUpdateResidentDetails: (patch: {
    fullName: string;
    email: string;
    mobilePhone: string;
    idNumber: string;
    emergencyContact: string;
  }) => void;
  onCompleteSignature: (payload: {
    idNumber: string;
    emergencyContact: string;
    signerName: string;
    signatureDataUrl: string | null;
    signedAt: string;
  }) => void;
  onClose: () => void;
}

export function LeaseAgreementModal({
  record,
  residentName,
  residentEmail,
  residentPhone,
  leaseDocument,
  mode,
  onUpdateResidentDetails,
  onCompleteSignature,
  onClose,
}: LeaseAgreementModalProps) {
  const isReadOnly = mode === 'view' || leaseDocument.signed;

  const [fullName, setFullName] = useState(residentName || record.tenantName || '');
  const [idNumber, setIdNumber] = useState(leaseDocument.idNumber || '');
  const [email, setEmail] = useState(residentEmail || record.tenantEmail || '');
  const [phone, setPhone] = useState(residentPhone || record.tenantPhone || '');
  const [emergencyContact, setEmergencyContact] = useState(leaseDocument.emergencyContact || '');
  const [signatureMode, setSignatureMode] = useState<'draw' | 'type'>('draw');
  const [typedSignature, setTypedSignature] = useState(residentName || record.tenantName || '');
  const [hasDrawnStroke, setHasDrawnStroke] = useState(Boolean(leaseDocument.signatureDataUrl));
  const [formError, setFormError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#000000';

    if (leaseDocument.signatureDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = leaseDocument.signatureDataUrl;
    }
  }, [leaseDocument.signatureDataUrl, signatureMode]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isReadOnly) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const { x, y } = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || isReadOnly) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawnStroke(true);
    setFormError(null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnStroke(false);
  };

  const handleDownloadPdf = () => {
    const signatureHtml = leaseDocument.signatureDataUrl
      ? `<img src="${leaseDocument.signatureDataUrl}" alt="Resident signature" style="max-height:64px;" />`
      : `<div style="font-family: Georgia, serif; font-style: italic; font-size: 22px;">${
          leaseDocument.signerName || fullName || record.tenantName
        }</div>`;

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Lease Agreement ${record.leaseNumber}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "DM Sans", sans-serif; color: #000; padding: 40px; max-width: 720px; margin: 0 auto; line-height: 1.5; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .meta { font-size: 13px; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #ddd; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; margin: 16px 0 24px; font-size: 13px; }
  .label { font-weight: 600; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.04em; }
  .clause { font-size: 13px; margin-bottom: 12px; }
  .sig-box { margin-top: 28px; padding-top: 16px; border-top: 1px solid #ddd; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
</style>
</head>
<body>
  <h1>Residential Lease Agreement</h1>
  <div class="meta">Lease ${record.leaseNumber} · ${record.organisationName}</div>
  <div class="grid">
    <div><div class="label">Property</div><div>${record.propertyName}, ${record.buildingName}</div></div>
    <div><div class="label">Residence</div><div>Unit ${record.unitNumber} (${record.unitType})</div></div>
    <div><div class="label">Address</div><div>${record.streetAddress}, ${record.suburb}, ${record.city}</div></div>
    <div><div class="label">Lease Period</div><div>${record.leaseStart} to ${record.leaseEnd}</div></div>
    <div><div class="label">Monthly Rent</div><div>${formatZar(record.monthlyRentZar)} (due day ${record.dueDayOfMonth})</div></div>
    <div><div class="label">Security Deposit</div><div>${formatZar(record.depositHeldZar)}</div></div>
    <div><div class="label">Resident</div><div>${fullName || record.tenantName}</div></div>
    <div><div class="label">ID / Passport</div><div>${idNumber || 'On file'}</div></div>
    <div><div class="label">Email</div><div>${email || record.tenantEmail}</div></div>
    <div><div class="label">Mobile</div><div>${phone || record.tenantPhone}</div></div>
  </div>
  <div class="clause"><strong>1. Occupation & Use.</strong> The Landlord grants the Resident residential occupation of Unit ${record.unitNumber} at ${record.propertyName} for the lease period specified above.</div>
  <div class="clause"><strong>2. Rental & Deposit.</strong> Monthly rental of ${formatZar(record.monthlyRentZar)} is payable in advance on or before day ${record.dueDayOfMonth} of each month. The deposit of ${formatZar(record.depositHeldZar)} is held in an interest-bearing trust account in terms of the Rental Housing Act.</div>
  <div class="clause"><strong>3. Maintenance & House Rules.</strong> The Resident agrees to maintain the interior of the unit in good order, log maintenance issues promptly via Lantenn, and abide by the building conduct rules.</div>
  <div class="sig-box">
    <div><div class="label">Landlord / Managing Agent</div><div style="margin-top:10px;font-weight:600;">${record.organisationName}</div></div>
    <div><div class="label">Resident Signature</div><div style="margin-top:8px;">${signatureHtml}</div></div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lease-${record.leaseNumber}.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSubmitSignature = () => {
    if (!fullName.trim()) {
      setFormError('Enter your full legal name on the lease agreement.');
      return;
    }
    if (!idNumber.trim()) {
      setFormError('Enter your ID or passport number to complete the lease.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Enter a valid email address.');
      return;
    }

    let signatureDataUrl: string | null = null;
    if (signatureMode === 'draw') {
      if (!hasDrawnStroke) {
        setFormError('Draw your signature in the signature box before signing.');
        return;
      }
      signatureDataUrl = canvasRef.current ? canvasRef.current.toDataURL('image/png') : null;
    } else if (!typedSignature.trim()) {
      setFormError('Type your full name to sign the lease.');
      return;
    }

    onUpdateResidentDetails({
      fullName: fullName.trim(),
      email: email.trim(),
      mobilePhone: phone.trim(),
      idNumber: idNumber.trim(),
      emergencyContact: emergencyContact.trim(),
    });

    onCompleteSignature({
      idNumber: idNumber.trim(),
      emergencyContact: emergencyContact.trim(),
      signerName: signatureMode === 'type' ? typedSignature.trim() : fullName.trim(),
      signatureDataUrl,
      signedAt: new Date().toISOString().slice(0, 10),
    });
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lease-modal-title"
      data-testid="lease-agreement-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border border-[#DCE0E6] bg-white text-black shadow-2xl">
        {/* Modal top bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4 text-black" />
            <div>
              <h2 id="lease-modal-title" className="font-display text-[15px] font-bold text-black">
                Residential Lease Agreement
              </h2>
              <div className="text-[12px] text-black">
                {record.leaseNumber} · {record.organisationName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D8DF] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-black hover:border-black"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download copy</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close lease agreement"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-black hover:bg-[#F3F4F6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable PDF-style document body */}
        <div className="flex-1 overflow-y-auto bg-[#F7F7F8] p-4 sm:p-6">
          <div className="mx-auto rounded-xl border border-[#E2E5EA] bg-white p-5 shadow-xs sm:p-7">
            {/* Document header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEEF2] pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-black">
                  {record.organisationName}
                </div>
                <div className="mt-0.5 font-display text-[18px] font-bold text-black">
                  Residential Lease Agreement
                </div>
              </div>
              <span
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold text-black ${
                  isReadOnly
                    ? 'border border-[#D4D8DF] bg-[#F7F7F7]'
                    : 'border border-[#F2C94C] bg-[#FFF9DB]'
                }`}
              >
                {isReadOnly ? 'Signed' : 'Fill & sign'}
              </span>
            </div>

            {/* Matched property & lease terms from owner */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-b border-[#ECEEF2] pb-4 text-[13px] text-black sm:grid-cols-3">
              <div>
                <div className="text-[11px] font-semibold text-black">Property</div>
                <div className="mt-0.5">{record.propertyName}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-black">Unit</div>
                <div className="mt-0.5">
                  {record.buildingName} · Unit {record.unitNumber}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-black">Address</div>
                <div className="mt-0.5">
                  {record.suburb}, {record.city}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-black">Lease period</div>
                <div className="mt-0.5 tabular-nums">
                  {record.leaseStart} – {record.leaseEnd}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-black">Monthly rent</div>
                <div className="mt-0.5 font-semibold tabular-nums">
                  {formatZar(record.monthlyRentZar)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-black">Deposit held</div>
                <div className="mt-0.5 tabular-nums">{formatZar(record.depositHeldZar)}</div>
              </div>
            </div>

            {/* Fillable resident details section */}
            <div className="mt-4 border-b border-[#ECEEF2] pb-4">
              <div className="text-[12.5px] font-bold text-black">Resident details</div>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="lease-resident-name" className="block text-[12px] font-semibold text-black">
                    Full legal name
                  </label>
                  <input
                    id="lease-resident-name"
                    data-testid="lease-resident-name"
                    type="text"
                    readOnly={isReadOnly}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (!typedSignature) setTypedSignature(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="Full name as per ID"
                    className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-[13px] text-black focus:outline-none ${
                      isReadOnly
                        ? 'border-[#E5E7EB] bg-[#FAFAFA]'
                        : 'border-[#D4D8DF] bg-white focus:border-black'
                    }`}
                  />
                </div>

                <div>
                  <label htmlFor="lease-resident-id" className="block text-[12px] font-semibold text-black">
                    ID / Passport number
                  </label>
                  <input
                    id="lease-resident-id"
                    data-testid="lease-resident-id"
                    type="text"
                    readOnly={isReadOnly}
                    value={isReadOnly ? idNumber || 'Verified on file' : idNumber}
                    onChange={(e) => {
                      setIdNumber(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="e.g. 9204155123084"
                    className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-[13px] text-black tabular-nums focus:outline-none ${
                      isReadOnly
                        ? 'border-[#E5E7EB] bg-[#FAFAFA]'
                        : 'border-[#D4D8DF] bg-white focus:border-black'
                    }`}
                  />
                </div>

                <div>
                  <label htmlFor="lease-resident-email" className="block text-[12px] font-semibold text-black">
                    Email address
                  </label>
                  <input
                    id="lease-resident-email"
                    type="email"
                    readOnly={isReadOnly}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setFormError(null);
                    }}
                    className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-[13px] text-black focus:outline-none ${
                      isReadOnly
                        ? 'border-[#E5E7EB] bg-[#FAFAFA]'
                        : 'border-[#D4D8DF] bg-white focus:border-black'
                    }`}
                  />
                </div>

                <div>
                  <label htmlFor="lease-resident-phone" className="block text-[12px] font-semibold text-black">
                    Mobile number
                  </label>
                  <input
                    id="lease-resident-phone"
                    type="tel"
                    readOnly={isReadOnly}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-[13px] text-black focus:outline-none ${
                      isReadOnly
                        ? 'border-[#E5E7EB] bg-[#FAFAFA]'
                        : 'border-[#D4D8DF] bg-white focus:border-black'
                    }`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="lease-emergency" className="block text-[12px] font-semibold text-black">
                    Emergency contact (optional)
                  </label>
                  <input
                    id="lease-emergency"
                    type="text"
                    readOnly={isReadOnly}
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Name and phone number"
                    className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-[13px] text-black focus:outline-none ${
                      isReadOnly
                        ? 'border-[#E5E7EB] bg-[#FAFAFA]'
                        : 'border-[#D4D8DF] bg-white focus:border-black'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Key lease clauses */}
            <div className="mt-4 space-y-2 border-b border-[#ECEEF2] pb-4 text-[12.5px] leading-relaxed text-black">
              <p>
                <strong>1. Occupation.</strong> The Landlord grants the Resident residential occupation
                of Unit {record.unitNumber} at {record.propertyName} from {record.leaseStart} to{' '}
                {record.leaseEnd}.
              </p>
              <p>
                <strong>2. Rent &amp; Deposit.</strong> Monthly rent of{' '}
                {formatZar(record.monthlyRentZar)} is payable in advance by day {record.dueDayOfMonth}{' '}
                of each month. The deposit of {formatZar(record.depositHeldZar)} is held in terms of
                the Rental Housing Act.
              </p>
              <p>
                <strong>3. Maintenance &amp; Rules.</strong> The Resident agrees to keep the unit in
                good order, report maintenance requests promptly, and follow building conduct rules.
              </p>
            </div>

            {/* Signature block */}
            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12.5px] font-bold text-black">Resident signature</div>
                {!isReadOnly && (
                  <div className="flex items-center gap-1.5 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setSignatureMode('draw')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold text-black ${
                        signatureMode === 'draw' ? 'bg-[#FFF9DB] border border-[#F2C94C]' : 'hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <PenLine className="h-3 w-3" />
                      <span>Draw</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignatureMode('type')}
                      className={`rounded-md px-2.5 py-1 font-semibold text-black ${
                        signatureMode === 'type' ? 'bg-[#FFF9DB] border border-[#F2C94C]' : 'hover:bg-[#F3F4F6]'
                      }`}
                    >
                      Type
                    </button>
                  </div>
                )}
              </div>

              {isReadOnly ? (
                <div className="mt-2.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3">
                  {leaseDocument.signatureDataUrl ? (
                    <img
                      src={leaseDocument.signatureDataUrl}
                      alt="Resident signature"
                      className="h-14 w-auto object-contain"
                    />
                  ) : (
                    <div className="font-serif text-[20px] italic text-black">
                      {leaseDocument.signerName || record.tenantName}
                    </div>
                  )}
                  <div className="mt-1 text-[11.5px] text-black">
                    Signed by {leaseDocument.signerName || record.tenantName}
                    {leaseDocument.signedAt ? ` on ${leaseDocument.signedAt}` : ` · Active lease ${record.leaseNumber}`}
                  </div>
                </div>
              ) : signatureMode === 'draw' ? (
                <div className="mt-2">
                  <div className="relative overflow-hidden rounded-lg border border-dashed border-[#B8BFC9] bg-[#FCFCFD]">
                    <canvas
                      ref={canvasRef}
                      data-testid="lease-signature-canvas"
                      width={560}
                      height={120}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerLeave={handlePointerUp}
                      className="block h-[110px] w-full cursor-crosshair touch-none"
                    />
                    {!hasDrawnStroke && (
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[12.5px] text-black/45">
                        Sign here using mouse or touch
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      onClick={handleClearCanvas}
                      className="inline-flex items-center gap-1 text-[12px] font-semibold text-black hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Clear signature</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2">
                  <input
                    type="text"
                    data-testid="lease-typed-signature"
                    value={typedSignature}
                    onChange={(e) => {
                      setTypedSignature(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="Type your full name"
                    className="w-full rounded-lg border border-[#D4D8DF] bg-white px-3.5 py-2.5 font-serif text-[20px] italic text-black focus:border-black focus:outline-none"
                  />
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-[#F2C94C] bg-[#FFF9DB] px-3.5 py-2 text-[12.5px] font-medium text-black"
                >
                  {formError}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer action bar */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D4D8DF] bg-white px-4 py-2 text-[13px] font-semibold text-black hover:border-black"
          >
            Close
          </button>
          {!isReadOnly && (
            <button
              type="button"
              data-testid="lease-sign-submit-btn"
              onClick={handleSubmitSignature}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEC701] px-4 py-2 text-[13px] font-bold text-black hover:bg-[#EBB800]"
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              <span>Sign lease agreement</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
