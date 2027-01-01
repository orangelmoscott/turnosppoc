"use client"
import { useState, useEffect } from "react";
import { AlertTriangle, Download, ShieldAlert, X } from "lucide-react";
import { getMonthName } from "@/utils/dates";

const CONFIRM_KEYWORD = "REGENERAR";

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
    onDownloadBackup: () => void;
    generating: boolean;
    month: number;
    year: number;
    shiftsCount: number;
    assignmentsCount: number;
}

export default function GenerateSafetyModal({
    isOpen,
    onClose,
    onConfirm,
    onDownloadBackup,
    generating,
    month,
    year,
    shiftsCount,
    assignmentsCount,
}: Props) {
    const [confirmText, setConfirmText] = useState("");

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !generating) onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, generating, onClose]);

    if (!isOpen) return null;

    const hasExistingShifts = shiftsCount > 0;
    const isUnlocked = !hasExistingShifts || confirmText.trim().toUpperCase() === CONFIRM_KEYWORD;
    const monthLabel = `${getMonthName(month, year).toUpperCase()} ${year}`;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isUnlocked || generating) return;
        await onConfirm();
    };

    const handleClose = () => {
        if (generating) return;
        setConfirmText("");
        onClose();
    };

    return (
        <div
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="generate-safety-title"
        >
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border">
                <div className={`px-6 py-4 flex items-center justify-between border-b ${hasExistingShifts ? "bg-red-50 border-red-200" : "bg-purple-50 border-purple-200"}`}>
                    <div className="flex items-center gap-2.5">
                        {hasExistingShifts ? (
                            <ShieldAlert className="text-red-600 shrink-0" size={22} />
                        ) : (
                            <AlertTriangle className="text-purple-600 shrink-0" size={22} />
                        )}
                        <h3 id="generate-safety-title" className={`font-bold text-lg ${hasExistingShifts ? "text-red-900" : "text-purple-900"}`}>
                            {hasExistingShifts ? "Confirmación de seguridad" : "Generar cuadrante automático"}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={generating}
                        className="text-gray-400 hover:text-gray-700 disabled:opacity-50"
                        aria-label="Cerrar modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div className="text-sm text-gray-700 space-y-2">
                        <p>
                            Estás a punto de generar automáticamente el cuadrante de{" "}
                            <span className="font-bold text-gray-900">{monthLabel}</span>.
                        </p>

                        {hasExistingShifts ? (
                            <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 text-red-900 space-y-2">
                                <p className="font-bold">
                                    Esta acción reemplazará por completo los datos actuales de este mes:
                                </p>
                                <ul className="list-disc list-inside text-xs space-y-1">
                                    <li>
                                        Se eliminarán <b>{shiftsCount} turnos</b> y <b>{assignmentsCount} asignaciones</b>.
                                    </li>
                                    <li>
                                        También se perderán los cambios manuales y turnos alternativos creados en {monthLabel}.
                                    </li>
                                    <li>
                                        Esta operación no se puede deshacer automáticamente.
                                    </li>
                                </ul>
                            </div>
                        ) : (
                            <p className="bg-gray-50 border rounded-lg p-3 text-xs text-gray-600">
                                Actualmente no hay turnos creados en {monthLabel}. Se generarán a partir de los horarios base configurados, respetando disponibilidad, parejas y descansos.
                            </p>
                        )}
                    </div>

                    {hasExistingShifts && (
                        <>
                            <button
                                type="button"
                                onClick={onDownloadBackup}
                                className="w-full flex items-center justify-center gap-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 py-2 rounded-lg text-sm font-medium transition"
                            >
                                <Download size={16} />
                                Descargar respaldo JSON de {monthLabel} antes
                            </button>

                            <div className="space-y-1.5">
                                <label htmlFor="confirm-keyword-input" className="block text-sm font-medium text-gray-700">
                                    Para confirmar que no es un error, escribe{" "}
                                    <span className="font-mono font-bold bg-gray-100 px-1.5 py-0.5 rounded text-red-700">
                                        {CONFIRM_KEYWORD}
                                    </span>
                                    :
                                </label>
                                <input
                                    id="confirm-keyword-input"
                                    type="text"
                                    value={confirmText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                    placeholder={CONFIRM_KEYWORD}
                                    autoComplete="off"
                                    disabled={generating}
                                    className="w-full border rounded-lg px-3 py-2 text-sm font-mono uppercase tracking-wider focus:ring-2 focus:ring-red-200 focus:border-red-400 outline-none"
                                />
                            </div>
                        </>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row gap-2 justify-end pt-2 border-t">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={generating}
                            autoFocus
                            className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={!isUnlocked || generating}
                            className={`px-4 py-2 rounded-lg font-bold text-white transition disabled:opacity-40 disabled:cursor-not-allowed ${hasExistingShifts
                                ? "bg-red-600 hover:bg-red-700"
                                : "bg-purple-700 hover:bg-purple-800"
                                }`}
                        >
                            {generating
                                ? "Generando..."
                                : hasExistingShifts
                                    ? "Sí, borrar y regenerar"
                                    : "Generar cuadrante"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
