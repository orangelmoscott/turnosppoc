"use client"
import { useState } from "react";
import VolunteerForm, { VolunteerFromDB } from "@/components/admin/VolunteerForm";
import VolunteerList from "@/components/admin/VolunteerList";

export default function AdminVolunteersPage() {
    const [refreshKey, setRefreshKey] = useState(0);

    // Estado para saber a quién estamos editando
    const [editingVolunteer, setEditingVolunteer] = useState<VolunteerFromDB | null>(null);

    const handleSuccess = () => {
        setRefreshKey(prev => prev + 1); // Recarga la lista
        setEditingVolunteer(null); // Sale del modo edición

        // Scroll suave hacia arriba para ver el resultado en la lista
        window.scrollTo({ top: 500, behavior: 'smooth' });
    };

    const handleEditClick = (vol: VolunteerFromDB) => {
        setEditingVolunteer(vol);
        // Scroll suave hacia arriba para ir al formulario
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancelEdit = () => {
        setEditingVolunteer(null);
    };

    return (
        <main className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-6xl mx-auto space-y-8">
                <h1 className="text-3xl font-bold text-gray-800">Gestión de Voluntarios</h1>

                {/* Formulario (Recibe si está en modo edición) */}
                <div className={`bg-white p-6 shadow-md rounded-xl border transition-colors ${editingVolunteer ? 'border-yellow-400 ring-2 ring-yellow-100' : 'border-gray-200'}`}>
                    <h2 className="text-xl font-semibold mb-4 text-gray-700">
                        {editingVolunteer ? 'Modificar Voluntario' : 'Registrar Nuevo Voluntario'}
                    </h2>
                    <VolunteerForm
                        onSuccess={handleSuccess}
                        volunteerToEdit={editingVolunteer}
                        onCancelEdit={handleCancelEdit}
                    />
                </div>

                {/* Listado (Pasa el evento de editar hacia arriba) */}
                <div className="bg-white p-6 shadow-md rounded-xl border border-gray-200">
                    <h2 className="text-xl font-semibold mb-4 text-gray-700">Directorio de Voluntarios</h2>
                    <VolunteerList
                        keyRefresh={refreshKey}
                        onEdit={handleEditClick}
                    />
                </div>
            </div>
        </main>
    );
}