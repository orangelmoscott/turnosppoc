import WeeklySlotsManager from "@/components/admin/WeeklySlotsManager";

export default function AdminShiftsPage() {
    return (
        <main className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-5xl mx-auto">
                <h1 className="text-3xl font-bold mb-2 text-gray-800">Configuración de Horarios</h1>
                <p className="text-gray-500 mb-8">Define los días y franjas horarias estándar disponibles para los voluntarios.</p>

                <div className="bg-white p-6 shadow-md rounded-xl">
                    <WeeklySlotsManager />
                </div>
            </div>
        </main>
    );
}