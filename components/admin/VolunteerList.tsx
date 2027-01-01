"use client"
import { useEffect, useState, useCallback, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { Trash2, Users, Pencil, Search, Phone, X } from "lucide-react";
import { VolunteerFromDB } from "./VolunteerForm";

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

type QuickFilter = "Todos" | "SinTelefono" | "SinDisponibilidad" | "ConGrupo";

interface Props {
    keyRefresh: number;
    onEdit: (volunteer: VolunteerFromDB) => void;
}

export default function VolunteerList({ keyRefresh, onEdit }: Props) {
    const supabase = useMemo(() => createClient(), []);
    const [volunteers, setVolunteers] = useState<VolunteerFromDB[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [roleFilter, setRoleFilter] = useState<"Todos" | "Capitan" | "Voluntario">("Todos");
    const [dayFilter, setDayFilter] = useState<string>("Todos");
    const [groupFilter, setGroupFilter] = useState<string>("Todos");
    const [quickFilter, setQuickFilter] = useState<QuickFilter>("Todos");

    const fetchVolunteers = useCallback(async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('volunteers')
            .select('*, availabilities(day_of_week, start_time, end_time)')
            .order('created_at', { ascending: false });

        if (error) {
            console.error(error);
            alert("Error cargando voluntarios: " + error.message);
        } else {
            setVolunteers((data as unknown as VolunteerFromDB[]) || []);
        }
        setLoading(false);
    }, [supabase]);

    useEffect(() => {
        let active = true;
        supabase
            .from('volunteers')
            .select('*, availabilities(day_of_week, start_time, end_time)')
            .order('created_at', { ascending: false })
            .then(({ data, error }) => {
                if (!active) return;
                if (error) {
                    console.error(error);
                    alert("Error cargando voluntarios: " + error.message);
                } else {
                    setVolunteers((data as unknown as VolunteerFromDB[]) || []);
                }
                setLoading(false);
            });
        return () => { active = false; };
    }, [supabase, keyRefresh]);

    const handleDelete = async (id: string) => {
        if (!confirm("¿Eliminar voluntario?")) return;
        const { error } = await supabase.from('volunteers').delete().eq('id', id);
        if (error) {
            alert("Error eliminando voluntario: " + error.message);
            return;
        }
        fetchVolunteers();
    };

    const uniqueGroups = useMemo(() => {
        const set = new Set<string>();
        volunteers.forEach(v => {
            if (v.group_id && v.group_id.trim()) set.add(v.group_id.trim());
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [volunteers]);

    const hasActiveFilters =
        searchTerm.trim() !== "" ||
        roleFilter !== "Todos" ||
        dayFilter !== "Todos" ||
        groupFilter !== "Todos" ||
        quickFilter !== "Todos";

    const clearFilters = () => {
        setSearchTerm("");
        setRoleFilter("Todos");
        setDayFilter("Todos");
        setGroupFilter("Todos");
        setQuickFilter("Todos");
    };

    const filteredVolunteers = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        return volunteers.filter((vol) => {
            if (roleFilter !== "Todos" && vol.role !== roleFilter) return false;
            if (dayFilter !== "Todos" && !vol.availabilities.some(a => a.day_of_week.trim() === dayFilter)) {
                return false;
            }
            if (groupFilter !== "Todos" && (vol.group_id || "").trim() !== groupFilter) {
                return false;
            }
            if (quickFilter === "SinTelefono" && (vol.phone || "").trim() !== "") return false;
            if (quickFilter === "SinDisponibilidad" && vol.availabilities.length > 0) return false;
            if (quickFilter === "ConGrupo" && (vol.group_id || "").trim() === "") return false;

            if (!query) return true;

            const haystack = [
                vol.full_name,
                vol.phone || "",
                vol.group_id || "",
                vol.notes || "",
            ].join(" ").toLowerCase();

            return haystack.includes(query);
        });
    }, [volunteers, searchTerm, roleFilter, dayFilter, groupFilter, quickFilter]);

    if (loading) return <div className="p-4 text-center text-gray-500">Cargando directorio...</div>;

    return (
        <div className="space-y-4">
            {/* Buscador y filtros fijos (sin scroll previo) */}
            <div className="sticky top-0 z-10 bg-white pb-3 border-b space-y-3">
                <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                    <div className="flex items-center gap-2 bg-gray-50 border rounded-lg px-3 py-2 flex-1">
                        <Search size={18} className="text-gray-400 shrink-0" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Buscar por nombre, teléfono, grupo o nota..."
                            className="bg-transparent border-none outline-none text-sm w-full text-gray-700"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm("")}
                                className="text-gray-400 hover:text-gray-600"
                                aria-label="Limpiar búsqueda"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value as "Todos" | "Capitan" | "Voluntario")}
                            className="border rounded-lg px-3 py-2 bg-gray-50 text-sm text-gray-700 outline-none"
                            aria-label="Filtrar por rol"
                        >
                            <option value="Todos">Todos los roles</option>
                            <option value="Capitan">Capitanes</option>
                            <option value="Voluntario">Voluntarios</option>
                        </select>

                        <select
                            value={dayFilter}
                            onChange={(e) => setDayFilter(e.target.value)}
                            className="border rounded-lg px-3 py-2 bg-gray-50 text-sm text-gray-700 outline-none"
                            aria-label="Filtrar por día disponible"
                        >
                            <option value="Todos">Todos los días</option>
                            {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>

                        {uniqueGroups.length > 0 && (
                            <select
                                value={groupFilter}
                                onChange={(e) => setGroupFilter(e.target.value)}
                                className="border rounded-lg px-3 py-2 bg-gray-50 text-sm text-gray-700 outline-none"
                                aria-label="Filtrar por grupo"
                            >
                                <option value="Todos">Todos los grupos</option>
                                {uniqueGroups.map(g => <option key={g} value={g}>{g}</option>)}
                            </select>
                        )}
                    </div>
                </div>

                {/* Filtros rápidos + contador */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {([
                            { value: "Todos", label: "Todos" },
                            { value: "SinTelefono", label: "Sin teléfono" },
                            { value: "SinDisponibilidad", label: "Sin disponibilidad" },
                            { value: "ConGrupo", label: "Con grupo" },
                        ] as const).map(chip => (
                            <button
                                key={chip.value}
                                type="button"
                                onClick={() => setQuickFilter(chip.value)}
                                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${quickFilter === chip.value
                                    ? "bg-black text-white border-black"
                                    : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                                    }`}
                            >
                                {chip.label}
                            </button>
                        ))}
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="px-2 py-1 text-xs text-red-600 hover:underline font-medium"
                            >
                                Limpiar filtros
                            </button>
                        )}
                    </div>

                    <span className="text-xs text-gray-500 whitespace-nowrap font-medium">
                        {filteredVolunteers.length} de {volunteers.length} voluntarios
                    </span>
                </div>
            </div>

            <div className="overflow-auto max-h-[68vh] border rounded-lg">
                <table className="w-full text-sm text-left text-gray-500">
                    <thead className="text-xs text-gray-700 uppercase bg-gray-50 sticky top-0 z-10 shadow-sm">
                        <tr>
                            <th className="px-4 py-3">Nombre</th>
                            <th className="px-4 py-3">Detalles</th>
                            <th className="px-4 py-3">Teléfono</th>
                            <th className="px-4 py-3">Notas</th>
                            <th className="px-4 py-3">Disponibilidad</th>
                            <th className="px-4 py-3 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredVolunteers.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-gray-400 italic">
                                    No se encontraron voluntarios con ese criterio.
                                </td>
                            </tr>
                        ) : (
                            filteredVolunteers.map((vol) => (
                                <tr key={vol.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-medium text-gray-900">
                                        {vol.full_name}
                                    </td>
                                    <td className="px-4 py-3">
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
                                    <td className="px-4 py-3 whitespace-nowrap">
                                        {vol.phone ? (
                                            <span className="flex items-center gap-1.5 text-xs text-gray-700">
                                                <Phone size={12} className="text-gray-400" />
                                                {vol.phone}
                                            </span>
                                        ) : (
                                            <span className="text-amber-600 italic text-xs">Sin teléfono</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 max-w-[200px]">
                                        {vol.notes ? (
                                            <span className="text-xs text-gray-700 break-words">{vol.notes}</span>
                                        ) : (
                                            <span className="text-gray-300 italic text-xs">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1 max-w-xs">
                                            {vol.availabilities.length > 0 ? vol.availabilities.map((av, i) => (
                                                <span key={i} className="bg-gray-100 border px-1.5 py-0.5 rounded text-[10px] text-gray-600">
                                                    {av.day_of_week.substring(0, 2)} {av.start_time.slice(0, 5)}
                                                </span>
                                            )) : <span className="text-amber-600 italic text-xs">Sin turnos</span>}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex justify-end gap-1">
                                            <button
                                                onClick={() => onEdit(vol)}
                                                className="text-blue-500 hover:bg-blue-50 p-2 rounded transition"
                                                title="Editar"
                                            >
                                                <Pencil size={18} />
                                            </button>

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
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
