'use client';

import { Building2, Calendar } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface HeaderProps {
  selectedTenant: string;
  onTenantChange: (tenantId: string) => void;
}

export function Header({ selectedTenant, onTenantChange }: HeaderProps) {
  const tenants = [
    { id: '1', name: 'Berlin Medical Center' },
    { id: '2', name: 'Munich Health Clinic' },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-blue-100 bg-white shadow-sm">
      <div className="container mx-auto px-6">
        <div className="flex h-16 items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 shadow-md">
              <Calendar className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                ClinicOS
              </h1>
              <p className="text-xs text-gray-500">Appointment Management</p>
            </div>
          </div>

          {/* Tenant Selector */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Clinic:</span>
            </div>
            <Select value={selectedTenant} onValueChange={onTenantChange}>
              <SelectTrigger className="w-[240px] border-gray-300 bg-white hover:border-blue-400 focus:border-blue-500 focus:ring-blue-500/20">
                <SelectValue placeholder="Select clinic" />
              </SelectTrigger>
              <SelectContent>
                {tenants.map((tenant) => (
                  <SelectItem key={tenant.id} value={tenant.id}>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500" />
                      {tenant.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </header>
  );
}

