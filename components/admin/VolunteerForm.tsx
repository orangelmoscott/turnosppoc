"use client"

import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { createClient } from "@/utils/supabase/client";
import { Trash2, Plus, Save, X } from "lucide-react"; // Añadido X para cancelar
import { useEffect, useState } from "react";

// Tipos
type WeeklySlot = { id: string; day_of_week: string; start_time: string; end_time: string };

// Tipo para los datos que vienen de la lista (DB)
export type VolunteerFromDB = {
    id: string;
    full_name: string;
    role: 'Capitan' | 'Voluntario';
    group_id: string | null;
    notes: string | null;
    phone: string | null;
    availabilities: { day_of_week: string; start_time: string; end_time: string }[];
};

type FormData = {
    full_name: string;
    role: 'Capitan' | 'Voluntario';
    group_id: string;
    notes: string;
    phone: string;
    availabilities: {
        day_of_week: string;
        slot_str: string;
    }[];
};

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

interface Props {
    onSuccess?: () => void;
    volunteerToEdit?: VolunteerFromDB | null; // Nuevo prop
    onCancelEdit?: () => void; // Nuevo prop
}

export default function VolunteerForm({ onSuccess, volunteerToEdit, onCancelEdit }: Props) {
    const supabase = createClient();
    const [availableSlots, setAvailableSlots] = useState<WeeklySlot[]>([]);

    // 1. Cargar Slots disponibles
    useEffect(() => {
        const loadSlots = async () => {
            const { data } = await supabase.from('weekly_slots').select('*');
            if (data) setAvailableSlots(data);
        };
        loadSlots();
    }, []);

    const { register, control, handleSubmit, reset, setValue } = useForm<FormData>({
        defaultValues: { availabilities: [] }
    });

    const { fields, append, remove, replace } = useFieldArray({ control, name: "availabilities" });

    // 2. DETECTAR MODO EDICIÓN: Si cambia volunteerToEdit, rellenar formulario
    useEffect(() => {
        if (volunteerToEdit) {
            setValue("full_name", volunteerToEdit.full_name);
            setValue("role", volunteerToEdit.role);
            setValue("group_id", volunteerToEdit.group_id || "");
            setValue("notes", volunteerToEdit.notes || "");
            setValue("phone", volunteerToEdit.phone || "");

            // Transformar disponibilidad de la DB al formato del Form (slot_str)
            const formattedAvails = volunteerToEdit.availabilities.map(av => ({
                day_of_week: av.day_of_week,
                slot_str: `${av.start_time}-${av.end_time}` // Reconstruir string
            }));

            replace(formattedAvails); // Remplazar arrays del form
        } else {
            // Si no hay voluntario (se canceló o terminó), limpiar
            reset({
                full_name: "",
                role: "Voluntario",
                group_id: "",
                notes: "",
                phone: "",
                availabilities: []
            });
        }
    }, [volunteerToEdit, setValue, replace, reset]);

    const onSubmit = async (data: FormData) => {
        let volId = volunteerToEdit?.id;

        if (volunteerToEdit) {
            // --- MODO ACTUALIZACIÓN ---

            // A. Actualizar datos básicos
            const { error: updateError } = await supabase
                .from('volunteers')
                .update({
                    full_name: data.full_name,
                    role: data.role,
                    group_id: data.group_id,
                    notes: data.notes,
                    phone: data.phone
                })
                .eq('id', volId);

            if (updateError) return alert("Error actualizando: " + updateError.message);

            // B. Borrar disponibilidades viejas (Estrategia simple: borrar todo e insertar nuevo)
            await supabase.from('availabilities').delete().eq('volunteer_id', volId);

        } else {
            // --- MODO CREACIÓN ---
            const { data: vol, error: volError } = await supabase
                .from('volunteers')
                .insert({
                    full_name: data.full_name,
                    role: data.role,
                    group_id: data.group_id,
                    notes: data.notes,
                    phone: data.phone
                })
                .select()
                .single();

            if (volError) return alert("Error creando: " + volError.message);
            volId = vol.id;
        }

        // C. Insertar nuevas disponibilidades (Común para crear y editar)
        if (volId && data.availabilities.length > 0) {
            const availabilityData = data.availabilities.map((item) => {
                const [start, end] = item.slot_str.split('-');
                return {
                    volunteer_id: volId,
                    day_of_week: item.day_of_week,
                    start_time: start,
                    end_time: end
                };
            });
            await supabase.from('availabilities').insert(availabilityData);
        }

        alert(volunteerToEdit ? "Voluntario actualizado" : "Voluntario creado");
        reset();
        if (onSuccess) onSuccess();
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className={`space-y-6 transition-all ${volunteerToEdit ? 'bg-yellow-50 p-4 rounded border border-yellow-200' : ''}`}>

            {/* Cabecera visual para saber si editamos */}
            {volunteerToEdit && (
                <div className="flex justify-between items-center text-yellow-800 mb-2">
                    <span className="font-bold text-sm">✏️ Editando a: {volunteerToEdit.full_name}</span>
                    <button type="button" onClick={onCancelEdit} className="text-xs underline flex items-center gap-1">
                        <X size={14} /> Cancelar Edición
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input {...register("full_name")} placeholder="Nombre Completo" required className="border p-2 rounded" />
                <select {...register("role")} className="border p-2 rounded">
                    <option value="Voluntario">Voluntario</option>
                    <option value="Capitan">Capitán</option>
                </select>
                <input {...register("group_id")} placeholder="ID Grupo (ej: GRP001)" className="border p-2 rounded" />
                <input {...register("phone")} placeholder="Teléfono / WhatsApp" className="border p-2 rounded" />
                <input {...register("notes")} placeholder="Notas" className="border p-2 rounded md:col-span-2" />
            </div>

            <div className="border-t pt-4">
                <h3 className="font-bold mb-3 text-sm text-gray-700">Disponibilidad</h3>
                <div className="space-y-2">
                    {fields.map((field, index) => (
                        <AvailabilityRow
                            key={field.id}
                            index={index}
                            register={register}
                            remove={remove}
                            control={control}
                            allSlots={availableSlots}
                        />
                    ))}
                </div>

                <button
                    type="button"
                    onClick={() => append({ day_of_week: "Lunes", slot_str: "" })}
                    className="mt-2 text-sm text-blue-600 font-medium flex items-center gap-1"
                >
                    <Plus size={16} /> Agregar horario
                </button>
            </div>

            <div className="flex gap-2">
                <button type="submit" className={`w-full py-3 rounded font-bold text-white transition ${volunteerToEdit ? 'bg-yellow-600 hover:bg-yellow-700' : 'bg-black hover:bg-gray-800'}`}>
                    {volunteerToEdit ? 'Actualizar Cambios' : 'Guardar Nuevo Voluntario'}
                </button>

                {volunteerToEdit && (
                    <button type="button" onClick={onCancelEdit} className="px-4 py-3 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50">
                        Cancelar
                    </button>
                )}
            </div>
        </form>
    );
}

// Subcomponente (Igual que antes)
function AvailabilityRow({ index, register, remove, control, allSlots }: any) {
    const selectedDay = useWatch({ control, name: `availabilities.${index}.day_of_week`, defaultValue: "Lunes" });
    const filteredSlots = allSlots.filter((s: WeeklySlot) => s.day_of_week === selectedDay).sort((a: any, b: any) => a.start_time.localeCompare(b.start_time));

    return (
        <div className="flex gap-2 items-center bg-gray-50/50 p-2 rounded border border-gray-100">
            <select {...register(`availabilities.${index}.day_of_week`)} className="border p-2 rounded w-1/3 text-sm">
                {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select {...register(`availabilities.${index}.slot_str`)} required className="border p-2 rounded w-full text-sm">
                <option value="">Horario...</option>
                {filteredSlots.map((s: WeeklySlot) => (
                    <option key={s.id} value={`${s.start_time}-${s.end_time}`}>
                        {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                    </option>
                ))}
            </select>
            <button type="button" onClick={() => remove(index)} className="text-red-500 p-2 hover:bg-red-100 rounded"><Trash2 size={16} /></button>
        </div>
    );
}