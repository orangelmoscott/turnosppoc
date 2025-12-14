"use client"
import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Trash2, Users, Pencil } from "lucide-react"; // Importar Pencil
import { VolunteerFromDB } from "./VolunteerForm"; // Importamos el tipo

interface Props {
    keyRefresh: number;
    onEdit: (volunteer: VolunteerFromDB) => void; // Nueva prop
}

export default function VolunteerList({ keyRefresh, onEdit }: Props) {
    const supabase = createClient();
    const [volunteers, setVolunteers] = useState<VolunteerFromDB[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchVolunteers = async () => {
        setLoading(true);
        // IMPORTANTE: Pedir start_time y end_time en la relación
        const { data, error } = await supabase
            .from('volunteers')
            .select('*, availabilities(day_of_week, start_time, end_time)')
            .order('created_at', { ascending: false });

        if (error) console.error(error);
        // Casteamos 'data' a nuestro tipo para evitar quejas de TS
        else setVolunteers((data as unknown as VolunteerFromDB[]) || []);
        setLoading(false);
    };

    useEffect(() => { fetchVolunteers(); }, [keyRefresh]);

    const handleDelete = async (id: string) => {
        if (!confirm("¿Eliminar voluntario?")) return;
        await supabase.from('volunteers').delete().eq('id', id);
        fetchVolunteers();
    };

    if (loading) return <div className="p-4 text-center text-gray-500">Cargando directorio...</div>;

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-500">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                    <tr>
                        <th className="px-6 py-3">Nombre</th>
                        <th className="px-6 py-3">Detalles</th>
                        <th className="px-6 py-3">Disponibilidad</th>
                        <th className="px-6 py-3 text-right">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    {volunteers.map((vol) => (
                        <tr key={vol.id} className="bg-white border-b hover:bg-gray-50">
                            <td className="px-6 py-4 font-medium text-gray-900 text-base">
                                {vol.full_name}
                            </td>
                            <td className="px-6 py-4">
                                <div className="flex flex-col gap-1">
                                    <span className={`w-fit px-2 py-0.5 rounded text-xs font-bold ${vol.role === 'Capitan' ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                                        {vol.role}
                                    </span>
                                    {vol.group_id && (
                                        <span className="flex items-center gap-1 text-xs text-gray-500">
                                            <Users size={12} /> {vol.group_id}
                                        </span>
                                    )}
                                </div>
                            </td>
                            <td className="px-6 py-4">
                                <div className="flex flex-wrap gap-1 max-w-xs">
                                    {vol.availabilities.length > 0 ? vol.availabilities.map((av, i) => (
                                        <span key={i} className="bg-gray-100 border px-1.5 py-0.5 rounded text-[10px] text-gray-600">
                                            {av.day_of_week.substring(0, 2)} {av.start_time.slice(0, 5)}
                                        </span>
                                    )) : <span className="text-gray-300 italic text-xs">Sin turnos</span>}
                                </div>
                            </td>
                            <td className="px-6 py-4 text-right">
                                <div className="flex justify-end gap-2">
                                    {/* Botón EDITAR */}
                                    <button
                                        onClick={() => onEdit(vol)}
                                        className="text-blue-500 hover:bg-blue-50 p-2 rounded transition"
                                        title="Editar"
                                    >
                                        <Pencil size={18} />
                                    </button>

                                    {/* Botón BORRAR */}
                                    <button
                                        onClick={() => handleDelete(vol.id)}
                                        className="text-red-400 hover:text-red-600 hover:bg-red-50 p-2 rounded transition"
                                        title="Eliminar"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}