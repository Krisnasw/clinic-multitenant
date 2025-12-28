"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Header } from "@/components/header";
import { BookingForm } from "@/components/booking-form";
import { DoctorSchedule } from "@/components/doctor-schedule";
import { setTenantId } from "@/lib/api";

export default function Home() {
  const [queryClient] = useState(() => new QueryClient());
  const [selectedTenant, setSelectedTenant] = useState<string>("1");
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // Update tenant ID in API client when changed
  useEffect(() => {
    setTenantId(selectedTenant);
    // Invalidate all queries when tenant changes
    queryClient.invalidateQueries();
  }, [selectedTenant, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-gray-50">
        <Header
          selectedTenant={selectedTenant}
          onTenantChange={setSelectedTenant}
        />

        <main className="container mx-auto px-6 py-8">
          {/* Booking Section */}
          <BookingForm
            onDoctorSelect={setSelectedDoctorId}
            onDateSelect={setSelectedDate}
            tenantId={selectedTenant}
          />

          {/* Doctor Schedule */}
          {selectedDoctorId && (
            <div className="mt-8">
              <DoctorSchedule doctorId={selectedDoctorId} date={selectedDate} />
            </div>
          )}
        </main>
      </div>
    </QueryClientProvider>
  );
}
