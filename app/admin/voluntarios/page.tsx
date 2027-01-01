"use client"
import { useState, useEffect } from "react";
import { Plus, X } from "lucide-react";
import VolunteerForm, { VolunteerFromDB } from "@/components/admin/VolunteerForm";
import VolunteerList from "@/components/admin/VolunteerList";

export default function AdminVolunteersPage() {
    const [refreshKey, setRefreshKey] = useState(0);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingVolunteer, setEditingVolunteer] = useState<VolunteerFromDB | null>(null);

    const openCreateModal = () => {
        setEditingVolunteer(null);
        setIsFormOpen(true);
    };

    const handleEditClick = (vol: VolunteerFromDB) => {
        setEditingVolunteer(vol);
        setIsFormOpen(true);
    };

    const handleCloseModal = () => {
        setIsFormOpen(false);
        setEditingVolunteer(null);
    };

    const handleSuccess = () => {
        setRefreshKey(prev => prev + 1);
        setIsFormOpen(false);
        setEditingVolunteer(null);
    };

    useEffect(() => {
        if (!isFormOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") handleCloseModal();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isFormOpen]);

    return (
        <main className="min-h-screen bg-gray-100 p-4 md:p-8">
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-800">Gestión de Voluntarios</h1>
                        <p className="text-sm text-gray-500 mt-1">
                            Busca, filtra y edita voluntarios sin desplazarte por el formulario.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-2 bg-black text-white px-4 py-2.5 rounded-lg font-bold hover:bg-gray-800 transition shadow-sm shrink-0"
                    >
                        <Plus size={18} /> Nuevo Voluntario
                    </button>
                </div>

                {/* Listado primero para acceder de inmediato al buscador */}
                <div className="bg-white p-4 md:p-6 shadow-md rounded-xl border border-gray-200">
                    <VolunteerList
                        keyRefresh={refreshKey}
                        onEdit={handleEditClick}
                    />
                </div>
            </div>

            {/* Modal para crear / editar voluntario */}
            {isFormOpen && (
                <div
                    className="fixed inset-0 bg-black/50 flex items-start sm:items-center justify-center z-50 p-4 overflow-y-auto"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="volunteer-modal-title"
                >
                    <div className={`bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 border ${editingVolunteer ? 'border-yellow-400' : 'border-gray-200'}`}>
                        <div className="flex items-center justify-between mb-4 pb-3 border-b">
                            <h2 id="volunteer-modal-title" className="text-xl font-bold text-gray-800">
                                {editingVolunteer ? 'Modificar Voluntario' : 'Registrar Nuevo Voluntario'}
                            </h2>
                            <button
                                type="button"
                                onClick={handleCloseModal}
                                className="text-gray-400 hover:text-black p-1 rounded hover:bg-gray-100"
                                aria-label="Cerrar modal"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <VolunteerForm
                            onSuccess={handleSuccess}
                            volunteerToEdit={editingVolunteer}
                            onCancelEdit={handleCloseModal}
                        />
                    </div>
                </div>
            )}
        </main>
    );
}
