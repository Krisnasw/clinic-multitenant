"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { Header } from "@/components/header";
import { BookingForm } from "@/components/booking-form";
import { DoctorSchedule } from "@/components/doctor-schedule";
import { setTenantId } from "@/lib/api";
import { Loader2 } from "lucide-react";

function DashboardContent() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [selectedTenant, setSelectedTenant] = useState<string>("1");
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isMounted, setIsMounted] = useState(false);

  // Handle client-side mounting
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsMounted(true);
  }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (isMounted && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isMounted, router]);

  // Update tenant ID in API client when changed
  useEffect(() => {
    setTenantId(selectedTenant);
  }, [selectedTenant]);

  // Show loading state during SSR and initial mount
  if (!isMounted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
          <p className="text-gray-600">Redirecting...</p>
        </div>
      </div>
    );
  }

  return (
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
  );
}

export default function DashboardPage() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <DashboardContent />
      </AuthProvider>
    </QueryClientProvider>
  );
}
