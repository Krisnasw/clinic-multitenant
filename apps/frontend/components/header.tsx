'use client';

import { useRouter } from 'next/navigation';
import { Building2, Calendar, LogOut, User } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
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
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  
  const tenants = [
    { id: '1', name: 'Berlin Medical Center' },
    { id: '2', name: 'Munich Health Clinic' },
  ];

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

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

          {/* Right Side: Tenant Selector & User Menu */}
          <div className="flex items-center gap-4">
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

            {/* User Menu */}
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3 pl-4 border-l border-gray-200">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100">
                    <User className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="hidden md:block">
                    <p className="text-sm font-medium text-gray-900">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-xs text-gray-500">{user.email}</p>
                  </div>
                </div>
                <Button
                  onClick={handleLogout}
                  variant="outline"
                  size="sm"
                  className="h-9 gap-2 border-gray-300 hover:border-red-400 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
                <Button
                  onClick={() => router.push('/login')}
                  variant="outline"
                  size="sm"
                  className="h-9"
                >
                  Login
                </Button>
                <Button
                  onClick={() => router.push('/register')}
                  size="sm"
                  className="h-9 bg-blue-600 hover:bg-blue-700"
                >
                  Sign Up
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

