/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Stethoscope,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Inbox,
  ArrowRight,
  ArrowLeft,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  servicesApi,
  patientsApi,
  availabilityApi,
  appointmentsApi,
  setTenantId,
  type AvailableSlot,
  type Doctor,
  type Service,
} from "@/lib/api";

interface BookingFormProps {
  onDoctorSelect?: (doctorId: number) => void;
  onDateSelect?: (date: Date) => void;
  onBookingSuccess?: () => void;
  tenantId?: string;
}

type WizardStep = "service" | "datetime" | "slot" | "patient" | "confirm";

export function BookingForm({
  onDoctorSelect,
  onDateSelect,
  onBookingSuccess,
  tenantId,
}: BookingFormProps) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();

  const [currentStep, setCurrentStep] = useState<WizardStep>("service");

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [fromDate, setFromDate] = useState<Date>(new Date());
  const [toDate, setToDate] = useState<Date>(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  );
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      setSelectedPatient(user.id.toString());
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (tenantId) {
      // Update the API client's tenant ID first
      setTenantId(tenantId);
      
      // Invalidate all queries to force refetch with new tenant
      queryClient.invalidateQueries();

      setCurrentStep("service");
      setSelectedService(null);
      setSelectedDoctor(null);
      setFromDate(new Date());
      setToDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      setAvailableSlots([]);
      setSelectedSlot(null);
      setSelectedPatient(isAuthenticated && user ? user.id.toString() : "");
      setNotes("");
      setIsSearching(false);
    }
  }, [tenantId, isAuthenticated, user, queryClient]);

  const { data: servicesData } = useQuery({
    queryKey: ["services", tenantId],
    queryFn: () => servicesApi.getAll(),
  });

  const { data: patientsData } = useQuery({
    queryKey: ["patients", tenantId],
    queryFn: () => patientsApi.getAll(),
  });

  const { data: serviceDoctorsData } = useQuery({
    queryKey: ["service-doctors", tenantId, selectedService?.id],
    queryFn: () => servicesApi.getDoctors(selectedService!.id),
    enabled: !!selectedService,
  });

  const services = servicesData?.data.data || [];
  const patients = patientsData?.data.data || [];

  const availableDoctors = selectedService
    ? serviceDoctorsData?.data.data || []
    : [];

  const handleSearchAvailability = async () => {
    if (!selectedService) {
      toast.error("Please select a service");
      return;
    }

    setIsSearching(true);
    try {
      const response = await availabilityApi.search({
        serviceId: selectedService.id,
        from: `${format(fromDate, "yyyy-MM-dd")}T00:00:00Z`,
        to: `${format(toDate, "yyyy-MM-dd")}T23:59:59Z`,
        doctorId: selectedDoctor?.id,
        limit: 3,
      });

      setAvailableSlots(response.data.data.availableSlots);
      setSelectedSlot(null);

      if (response.data.data.availableSlots.length === 0) {
        toast.info("No available slots found", {
          description: "Try adjusting your search criteria",
        });
      } else {
        setCurrentStep("slot");
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error("Search failed", {
        description: err.response?.data?.message || "Please try again",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const steps: { id: WizardStep; label: string; icon: any }[] = [
    { id: "service", label: "Service & Doctor", icon: Stethoscope },
    { id: "datetime", label: "Date", icon: CalendarIcon },
    { id: "slot", label: "Time Slot", icon: Clock },
    { id: "patient", label: "Patient Info", icon: User },
    { id: "confirm", label: "Confirm", icon: CheckCircle2 },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep);

  const canProceedToDateTime = selectedService !== null;
  const canSearchSlots = selectedService !== null;
  const canProceedToPatient = selectedSlot !== null;
  const canConfirm = selectedPatient !== "";

  const handleNext = () => {
    if (currentStep === "service" && canProceedToDateTime) {
      setCurrentStep("datetime");
    } else if (currentStep === "datetime" && canSearchSlots) {
      handleSearchAvailability();
    } else if (currentStep === "slot" && canProceedToPatient) {
      setCurrentStep("patient");
    } else if (currentStep === "patient" && canConfirm) {
      setCurrentStep("confirm");
    }
  };

  const handleBack = () => {
    if (currentStep === "datetime") setCurrentStep("service");
    else if (currentStep === "slot") setCurrentStep("datetime");
    else if (currentStep === "patient") setCurrentStep("slot");
    else if (currentStep === "confirm") setCurrentStep("patient");
  };

  const createAppointmentMutation = useMutation({
    mutationFn: (data: {
      doctorId: number;
      patientId: number;
      serviceId: number;
      roomId: number;
      deviceIds: number[];
      startsAt: string;
      endsAt: string;
      notes?: string;
    }) => appointmentsApi.create(data),
    onSuccess: () => {
      toast.success("Appointment booked!", {
        description: "Your appointment has been confirmed",
      });

      queryClient.invalidateQueries({ queryKey: ["doctor-schedule"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });

      setCurrentStep("service");
      setAvailableSlots([]);
      setSelectedSlot(null);
      setSelectedService(null);
      setSelectedDoctor(null);
      setSelectedPatient("");
      setNotes("");
      onBookingSuccess?.();
    },
    onError: (error: unknown) => {
      const err = error as { response?: { data?: { message?: string } } };
      const errorMessage =
        err.response?.data?.message || "Failed to book appointment";
      toast.error("Booking failed", {
        description: errorMessage,
      });
    },
  });

  const handleBookSlot = (slot: AvailableSlot) => {
    setSelectedSlot(slot);
    if (slot.doctorId) {
      onDoctorSelect?.(slot.doctorId);
      onDateSelect?.(new Date(slot.startsAt));
    }
  };

  const handleConfirmBooking = () => {
    if (!selectedSlot || !selectedService || !selectedPatient) {
      toast.error("Missing information", {
        description: "Please complete all required fields",
      });
      return;
    }

    createAppointmentMutation.mutate({
      doctorId: selectedSlot.doctorId,
      patientId: parseInt(selectedPatient),
      serviceId: selectedService.id,
      roomId: selectedSlot.roomId || 1,
      deviceIds: selectedSlot.deviceIds || [],
      startsAt: selectedSlot.startsAt,
      endsAt: selectedSlot.endsAt,
      notes: notes || undefined,
    });
  };

  return (
    <div className="w-full">
      <Card className="border border-gray-200 bg-white shadow-xl">
        <CardContent className="p-8">
          {}
          <div className="mb-10">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-3xl font-bold text-gray-900">
                Book an Appointment
              </h2>
              <div className="flex items-center gap-2">
                <div className="text-sm font-medium text-gray-600">
                  Step {currentStepIndex + 1} of {steps.length}
                </div>
                <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-500 ease-out"
                    style={{
                      width: `${
                        ((currentStepIndex + 1) / steps.length) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="relative flex items-start justify-between px-4">
              {steps.map((step, index) => {
                const Icon = step.icon;
                const isActive = currentStep === step.id;
                const isCompleted = index < currentStepIndex;

                return (
                  <div
                    key={step.id}
                    className="flex items-center flex-1 relative"
                  >
                    <div className="flex flex-col items-center flex-1 relative z-10">
                      {}
                      <div className="relative">
                        {}
                        {!isActive && !isCompleted && (
                          <div className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white border-2 border-gray-300 text-xs font-bold text-gray-600">
                            {index + 1}
                          </div>
                        )}

                        <div
                          className={`flex h-14 w-14 items-center justify-center rounded-full transition-all duration-500 ${
                            isCompleted
                              ? "bg-gradient-to-br from-green-500 to-green-600 shadow-xl shadow-green-500/40 ring-4 ring-green-100"
                              : isActive
                              ? "bg-gradient-to-br from-blue-600 to-blue-700 shadow-xl shadow-blue-500/50 scale-110 ring-4 ring-blue-100"
                              : "bg-gray-100 border-2 border-gray-300"
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-7 w-7 text-white animate-fade-in" />
                          ) : (
                            <Icon
                              className={`h-7 w-7 transition-all duration-300 ${
                                isActive
                                  ? "text-white"
                                  : isCompleted
                                  ? "text-white"
                                  : "text-gray-400"
                              }`}
                            />
                          )}
                        </div>

                        {}
                        {isActive && (
                          <div className="absolute inset-0 rounded-full bg-blue-600 animate-ping opacity-20" />
                        )}
                      </div>

                      {}
                      <div className="mt-3 text-center">
                        <span
                          className={`block text-sm font-semibold transition-colors duration-300 ${
                            isActive
                              ? "text-blue-700"
                              : isCompleted
                              ? "text-green-700"
                              : "text-gray-400"
                          }`}
                        >
                          {step.label}
                        </span>
                        <span
                          className={`block text-xs mt-0.5 transition-colors duration-300 ${
                            isActive
                              ? "text-blue-600"
                              : isCompleted
                              ? "text-green-600"
                              : "text-gray-400"
                          }`}
                        >
                          {isCompleted
                            ? "Completed"
                            : isActive
                            ? "In Progress"
                            : "Pending"}
                        </span>
                      </div>
                    </div>

                    {}
                    {index < steps.length - 1 && (
                      <div className="absolute top-7 left-[calc(50%+28px)] right-[calc(50%-28px)] -translate-y-1/2 h-0.5">
                        <div className="relative w-full h-full">
                          {}
                          <div className="absolute inset-0 bg-gray-200" />
                          {}
                          <div
                            className={`absolute inset-0 transition-all duration-700 ease-out origin-left ${
                              isCompleted
                                ? "scale-x-100 bg-green-500"
                                : "scale-x-0 bg-blue-500"
                            }`}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {}
          <div className="min-h-[450px] bg-gradient-to-br from-gray-50 to-white rounded-xl p-8 border border-gray-100">
            {}
            {currentStep === "service" && (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Select Service
                  </h3>
                  <Select
                    value={selectedService?.id.toString()}
                    onValueChange={(value) => {
                      const service = services.find(
                        (s) => s.id === parseInt(value)
                      );
                      setSelectedService(service || null);
                      setSelectedDoctor(null);
                      setAvailableSlots([]);
                      setSelectedSlot(null);
                    }}
                  >
                    <SelectTrigger className="h-12 border-gray-300 bg-white hover:border-blue-400 focus:border-blue-500 focus:ring-blue-500/20">
                      <SelectValue placeholder="Choose a service" />
                    </SelectTrigger>
                    <SelectContent>
                      {services.map((service) => (
                        <SelectItem
                          key={service.id}
                          value={service.id.toString()}
                        >
                          <div className="flex items-center justify-between gap-4 w-full">
                            <span className="font-medium">{service.name}</span>
                            <span className="text-xs text-gray-500">
                              {service.durationMin} min
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedService && (
                    <p className="mt-2 text-sm text-gray-600">
                      {selectedService.description}
                    </p>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Select Doctor{" "}
                    <span className="text-sm font-normal text-gray-400">
                      (optional)
                    </span>
                  </h3>
                  <Select
                    value={selectedDoctor?.id.toString() || "any"}
                    onValueChange={(value) => {
                      if (value === "any") {
                        setSelectedDoctor(null);
                      } else {
                        const doctor = availableDoctors.find(
                          (d) => d.id === parseInt(value)
                        );
                        setSelectedDoctor(doctor || null);
                      }
                      setAvailableSlots([]);
                      setSelectedSlot(null);
                    }}
                    disabled={!selectedService}
                  >
                    <SelectTrigger
                      className={`h-12 border-gray-300 bg-white hover:border-blue-400 focus:border-blue-500 focus:ring-blue-500/20 ${
                        !selectedService ? "opacity-50 cursor-not-allowed" : ""
                      }`}
                    >
                      <SelectValue
                        placeholder={
                          selectedService
                            ? "Any available doctor"
                            : "Select service first"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any available doctor</SelectItem>
                      {availableDoctors.map((doctor) => (
                        <SelectItem
                          key={doctor.id}
                          value={doctor.id.toString()}
                        >
                          <div className="flex flex-col">
                            <span className="font-medium">
                              Dr. {doctor.firstName} {doctor.lastName}
                            </span>
                            {doctor.specialization && (
                              <span className="text-xs text-gray-500">
                                {doctor.specialization}
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {}
            {currentStep === "datetime" && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Select Date Range
                </h3>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      From Date
                    </label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="h-12 w-full justify-start text-left font-normal border-gray-300 hover:border-blue-400 hover:bg-white"
                        >
                          <CalendarIcon className="mr-2 h-5 w-5 text-blue-600" />
                          {format(fromDate, "PPP")}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={fromDate}
                          onSelect={(date) => {
                            if (date) {
                              setFromDate(date);
                            }
                          }}
                          disabled={(date) =>
                            date < new Date(new Date().setHours(0, 0, 0, 0))
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-700">
                      To Date
                    </label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="h-12 w-full justify-start text-left font-normal border-gray-300 hover:border-blue-400 hover:bg-white"
                        >
                          <CalendarIcon className="mr-2 h-5 w-5 text-blue-600" />
                          {format(toDate, "PPP")}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={toDate}
                          onSelect={(date) => {
                            if (date) {
                              setToDate(date);
                            }
                          }}
                          disabled={(date) => date < fromDate}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800">
                    <strong>Selected Service:</strong> {selectedService?.name} (
                    {selectedService?.durationMin} min)
                  </p>
                  {selectedDoctor && (
                    <p className="text-sm text-blue-800 mt-1">
                      <strong>Doctor:</strong> Dr. {selectedDoctor.firstName}{" "}
                      {selectedDoctor.lastName}
                    </p>
                  )}
                </div>
              </div>
            )}

            {}
            {currentStep === "slot" && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Choose Your Time Slot ({availableSlots.length} available)
                </h3>

                {isSearching ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Loader2 className="h-12 w-12 animate-spin text-blue-600 mb-4" />
                    <p className="text-gray-600 font-medium">
                      Searching for available slots...
                    </p>
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-50 mb-4">
                      <Inbox className="h-10 w-10 text-gray-400" />
                    </div>
                    <p className="text-gray-600 font-medium text-center">
                      No slots available
                    </p>
                    <p className="text-sm text-gray-400 mt-1 text-center max-w-xs">
                      Try adjusting your date range
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[500px] overflow-y-auto p-4">
                    {Object.entries(
                      availableSlots.reduce((acc, slot) => {
                        const dateKey = format(
                          new Date(slot.startsAt),
                          "yyyy-MM-dd"
                        );
                        if (!acc[dateKey]) acc[dateKey] = [];
                        acc[dateKey].push(slot);
                        return acc;
                      }, {} as Record<string, AvailableSlot[]>)
                    ).map(([dateKey, slots]) => (
                      <div key={dateKey} className="space-y-2">
                        <div className="sticky top-0 bg-gradient-to-r from-gray-50 to-gray-100 px-4 py-2 rounded-lg border border-gray-200 z-10">
                          <h4 className="text-sm font-semibold text-gray-700">
                            {format(new Date(dateKey), "EEEE, MMMM dd, yyyy")}
                          </h4>
                          <p className="text-xs text-gray-500">
                            {slots.length} slots available
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 pl-2">
                          {slots.map((slot, index) => (
                            <button
                              key={index}
                              onClick={() => handleBookSlot(slot)}
                              className={`group relative rounded-xl p-4 text-left transition-all duration-300 ${
                                selectedSlot === slot
                                  ? "bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/30 scale-[1.02] border-2 border-blue-400"
                                  : "border-2 border-gray-200 bg-white hover:border-blue-300 hover:shadow-md"
                              }`}
                            >
                              {selectedSlot === slot && (
                                <div className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-green-500 shadow-lg z-10">
                                  <Check className="h-4 w-4 text-white" />
                                </div>
                              )}
                              <div className="flex items-center gap-3">
                                <div
                                  className={`flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-300 ${
                                    selectedSlot === slot
                                      ? "bg-white/20 backdrop-blur-sm"
                                      : "bg-gray-100 group-hover:bg-blue-50"
                                  }`}
                                >
                                  <Clock
                                    className={`h-5 w-5 ${
                                      selectedSlot === slot
                                        ? "text-white"
                                        : "text-gray-600 group-hover:text-blue-600"
                                    }`}
                                  />
                                </div>
                                <div>
                                  <div
                                    className={`font-bold ${
                                      selectedSlot === slot
                                        ? "text-white"
                                        : "text-gray-900"
                                    }`}
                                  >
                                    {format(new Date(slot.startsAt), "HH:mm")}
                                  </div>
                                  <div
                                    className={`text-xs ${
                                      selectedSlot === slot
                                        ? "text-blue-100"
                                        : "text-gray-500"
                                    }`}
                                  >
                                    {slot.doctorName}
                                  </div>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {}
            {currentStep === "patient" && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Patient Information
                </h3>
                <div className="space-y-4">
                  {isAuthenticated && user ? (
                    <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600">
                          <User className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm text-blue-800 font-medium mb-1">
                            Booking as:
                          </p>
                          <p className="text-lg font-bold text-gray-900">
                            {user.firstName} {user.lastName}
                          </p>
                          {user.email && (
                            <p className="text-sm text-gray-600 mt-0.5">
                              {user.email}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-2 block">
                        Select Patient
                      </label>
                      <Select
                        value={selectedPatient}
                        onValueChange={setSelectedPatient}
                      >
                        <SelectTrigger className="h-12 border-gray-300 bg-white hover:border-blue-400 focus:border-blue-500 focus:ring-blue-500/20">
                          <SelectValue placeholder="Choose a patient" />
                        </SelectTrigger>
                        <SelectContent>
                          {patients.map((patient) => (
                            <SelectItem
                              key={patient.id}
                              value={patient.id.toString()}
                            >
                              <div className="flex flex-col">
                                <span className="font-medium">
                                  {patient.firstName} {patient.lastName}
                                </span>
                                {patient.email && (
                                  <span className="text-xs text-gray-500">
                                    {patient.email}
                                  </span>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Notes{" "}
                      <span className="text-gray-400 font-normal">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={4}
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 transition-colors hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      placeholder="Any special requirements or notes..."
                    />
                  </div>
                </div>
              </div>
            )}

            {}
            {currentStep === "confirm" && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Confirm Your Appointment
                </h3>
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <Stethoscope className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="text-sm text-gray-600">Service</p>
                      <p className="font-semibold text-gray-900">
                        {selectedService?.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {selectedService?.durationMin} minutes
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="text-sm text-gray-600">Date & Time</p>
                      <p className="font-semibold text-gray-900">
                        {selectedSlot &&
                          format(
                            new Date(selectedSlot.startsAt),
                            "EEEE, MMMM dd, yyyy"
                          )}
                      </p>
                      <p className="text-sm text-gray-700">
                        {selectedSlot &&
                          `${format(
                            new Date(selectedSlot.startsAt),
                            "HH:mm"
                          )} - ${format(
                            new Date(selectedSlot.endsAt),
                            "HH:mm"
                          )}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <User className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="text-sm text-gray-600">Patient</p>
                      <p className="font-semibold text-gray-900">
                        {
                          patients.find(
                            (p) => p.id.toString() === selectedPatient
                          )?.firstName
                        }{" "}
                        {
                          patients.find(
                            (p) => p.id.toString() === selectedPatient
                          )?.lastName
                        }
                      </p>
                    </div>
                  </div>

                  {notes && (
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                      <div>
                        <p className="text-sm text-gray-600">Notes</p>
                        <p className="text-sm text-gray-700">{notes}</p>
                      </div>
                    </div>
                  )}
                </div>

                {createAppointmentMutation.isError && (
                  <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800">
                    <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
                    <div>
                      {(() => {
                        const err = createAppointmentMutation.error as {
                          response?: { data?: { message?: string } };
                        };
                        return (
                          err?.response?.data?.message ||
                          "Failed to book appointment. Please try again."
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
            {currentStep !== "service" ? (
              <Button
                onClick={handleBack}
                variant="outline"
                className="h-11 px-6"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            ) : (
              <div />
            )}

            {currentStep === "confirm" ? (
              <Button
                onClick={handleConfirmBooking}
                disabled={createAppointmentMutation.isPending}
                className="h-11 px-8 bg-green-600 hover:bg-green-700 text-white"
              >
                {createAppointmentMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Booking...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-5 w-5" />
                    Confirm Booking
                  </>
                )}
              </Button>
            ) : (
              <Button
                onClick={handleNext}
                disabled={
                  (currentStep === "service" && !canProceedToDateTime) ||
                  (currentStep === "datetime" && !canSearchSlots) ||
                  (currentStep === "slot" && !canProceedToPatient) ||
                  (currentStep === "patient" && !canConfirm) ||
                  isSearching
                }
                className="h-11 px-6 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {currentStep === "datetime" && isSearching ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Searching...
                  </>
                ) : (
                  <>
                    Next
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
