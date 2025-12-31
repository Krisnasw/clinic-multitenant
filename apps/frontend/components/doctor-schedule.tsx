'use client';

import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar, Clock, User, Stethoscope, MapPin, FileText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { doctorsApi, type Appointment } from '@/lib/api';

interface DoctorScheduleProps {
  doctorId: number;
  date: Date;
  tenantId?: string;
}

export function DoctorSchedule({ doctorId, date, tenantId }: DoctorScheduleProps) {
  const from = format(date, 'yyyy-MM-dd') + 'T00:00:00Z';
  const to = format(date, 'yyyy-MM-dd') + 'T23:59:59Z';

  const { data, isLoading } = useQuery({
    queryKey: ['doctor-schedule', tenantId, doctorId, from, to],
    queryFn: () => doctorsApi.getSchedule(doctorId, from, to),
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  const appointments = Array.isArray(data?.data.data) ? data.data.data : [];

  return (
    <Card className="border border-gray-200 bg-white shadow-lg">
      <CardContent className="p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Daily Schedule</h3>
            <p className="text-sm text-gray-500">
              {format(date, 'EEEE, MMMM dd, yyyy')}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-600 shadow-md">
            <Calendar className="h-6 w-6 text-white" />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-lg bg-gray-100"
              />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-lg bg-gray-100">
              <Calendar className="h-8 w-8 text-gray-400" />
            </div>
            <h4 className="mb-2 text-lg font-semibold text-gray-900">No appointments</h4>
            <p className="text-sm text-gray-500">
              No appointments scheduled for this day
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appointment: Appointment) => (
              <div
                key={appointment.id}
                className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
              >
                {}
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                      <Clock className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">
                        {format(new Date(appointment.startsAt), 'HH:mm')} -{' '}
                        {format(new Date(appointment.endsAt), 'HH:mm')}
                      </div>
                      <div className="text-xs text-gray-500">
                        {appointment.service?.durationMin} minutes
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      appointment.status === 'CONFIRMED' || appointment.status === 'scheduled'
                        ? 'bg-green-50 text-green-700 border border-green-200'
                        : appointment.status === 'PENDING'
                        ? 'bg-yellow-50 text-yellow-700 border border-yellow-200'
                        : 'bg-gray-50 text-gray-700 border border-gray-200'
                    }`}
                  >
                    {appointment.status.toUpperCase()}
                  </span>
                </div>

                {}
                <div className="space-y-2 text-sm">
                  {/* Doctor */}
                  {appointment.doctor && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Stethoscope className="h-4 w-4 text-gray-400" />
                      <span className="font-medium">
                        Dr. {appointment.doctor.firstName} {appointment.doctor.lastName}
                      </span>
                      {appointment.doctor.specialization && (
                        <span className="text-xs text-gray-400">
                          • {appointment.doctor.specialization}
                        </span>
                      )}
                    </div>
                  )}

                  {}
                  {appointment.patient && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <User className="h-4 w-4 text-gray-400" />
                      <span className="font-medium">
                        {appointment.patient.firstName} {appointment.patient.lastName}
                      </span>
                      {appointment.patient.phone && (
                        <span className="text-xs text-gray-400">
                          • {appointment.patient.phone}
                        </span>
                      )}
                    </div>
                  )}

                  {}
                  {appointment.service && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Stethoscope className="h-4 w-4 text-gray-400" />
                      <span>{appointment.service.name}</span>
                    </div>
                  )}

                  {}
                  {appointment.room && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="h-4 w-4 text-gray-400" />
                      <span>{appointment.room.name} ({appointment.room.roomNumber})</span>
                    </div>
                  )}

                  {}
                  {appointment.notes && (
                    <div className="flex items-start gap-2 text-gray-600">
                      <FileText className="h-4 w-4 mt-0.5 text-gray-400" />
                      <span className="text-xs">{appointment.notes}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
