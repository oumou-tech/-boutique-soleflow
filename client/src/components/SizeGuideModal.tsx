import { useState } from 'react';
import { Ruler, X } from 'lucide-react';
import { SIZE_GUIDE_TABLE } from '../lib/format';

export function SizeGuideModal({
  open,
  onClose,
  onSelectSize,
}: {
  open: boolean;
  onClose: () => void;
  onSelectSize?: (eu: number) => void;
}) {
  const [footCm, setFootCm] = useState<string>('26.5');

  if (!open) return null;

  const parsedCm = Number(footCm);
  const recommended = Number.isFinite(parsedCm) && parsedCm >= 20 && parsedCm <= 32
    ? SIZE_GUIDE_TABLE.find((r) => r.cm >= parsedCm) ?? SIZE_GUIDE_TABLE[SIZE_GUIDE_TABLE.length - 1]
    : null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#111110]/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="animate-fade-up relative bg-white rounded-3xl w-full max-w-xl max-h-[88vh] overflow-y-auto shadow-2xl border border-[#E5E2DB]">
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm flex items-center justify-between px-6 py-4 border-b border-[#E5E2DB]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F1EFEA] flex items-center justify-center">
              <Ruler className="w-4 h-4 text-[#E14D2A]" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg leading-tight">
                Guide des tailles interactif
              </h3>
              <p className="text-xs text-[#62605A]">Correspondances EU / UK / US / CM</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[#F1EFEA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Interactive Foot Length Calculator */}
          <div className="rounded-2xl bg-[#F8F7F4] border border-[#E5E2DB] p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="foot-cm" className="text-sm font-semibold">
                Longueur de votre pied (cm)
              </label>
              <span className="font-display font-bold text-base text-[#E14D2A] tabular-nums">
                {footCm} cm
              </span>
            </div>
            <input
              id="foot-cm"
              type="range"
              min="22"
              max="29.5"
              step="0.5"
              value={footCm}
              onChange={(e) => setFootCm(e.target.value)}
              className="w-full accent-[#E14D2A]"
            />
            {recommended && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-sm text-[#3F3E3A]">
                  Pointure recommandée :{' '}
                  <strong className="font-display text-base text-[#111110]">
                    EU {recommended.eu}
                  </strong>{' '}
                  <span className="text-xs text-[#62605A]">
                    (UK {recommended.uk} · US H {recommended.usMen})
                  </span>
                </p>
                {onSelectSize && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSize(recommended.eu);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
                  >
                    Choisir EU {recommended.eu}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E5E2DB]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8F7F4] text-xs uppercase tracking-wider text-[#62605A]">
                <tr>
                  <th className="px-4 py-3 font-semibold">EU</th>
                  <th className="px-4 py-3 font-semibold">UK</th>
                  <th className="px-4 py-3 font-semibold">US Homme</th>
                  <th className="px-4 py-3 font-semibold">US Femme</th>
                  <th className="px-4 py-3 font-semibold text-right">Pied (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] tabular-nums">
                {SIZE_GUIDE_TABLE.map((row) => {
                  const isMatch = recommended?.eu === row.eu;
                  return (
                    <tr
                      key={row.eu}
                      className={isMatch ? 'bg-[#E14D2A]/8 font-semibold text-[#111110]' : ''}
                    >
                      <td className="px-4 py-2.5">{row.eu}</td>
                      <td className="px-4 py-2.5">{row.uk}</td>
                      <td className="px-4 py-2.5">{row.usMen}</td>
                      <td className="px-4 py-2.5">{row.usWomen}</td>
                      <td className="px-4 py-2.5 text-right">{row.cm.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-[#62605A] leading-relaxed">
            <strong>Conseil :</strong> mesurez votre pied en fin de journée, talon contre un mur,
            jusqu’à l’extrémité du plus long orteil. Entre deux pointures, privilégiez la pointure
            supérieure pour un confort optimal.
          </p>
        </div>
      </div>
    </div>
  );
}
