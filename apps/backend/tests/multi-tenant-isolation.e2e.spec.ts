

describe('Multi-Tenant Isolation (E2E)', () => {
  const API_URL = `http://localhost:${process.env.PORT || 3001}/api`;

  const tenant1Id = 1;
  const tenant2Id = 2;

  beforeAll(async () => {

    try {
      const response = await fetch(`${API_URL}/doctors`, {
        headers: { 'X-Tenant-Id': tenant1Id.toString() },
      });
      if (!response.ok) {
        throw new Error('Server not responding');
      }
    } catch (error) {
      console.error('\n❌ Backend server is not running!');
      console.error('Please start the server with: bun run start:dev\n');
      throw error;
    }
  });

  describe('Tenant Data Isolation', () => {
    it('should not allow tenant A to access tenant B doctors', async () => {

      const tenant2Response = await fetch(`${API_URL}/doctors`, {
        headers: { 'X-Tenant-Id': tenant2Id.toString() },
      });
      const tenant2Data = await tenant2Response.json();

      if (tenant2Data.data && tenant2Data.data.length > 0) {
        const tenant2DoctorId = tenant2Data.data[0].id;

        const response = await fetch(`${API_URL}/doctors/${tenant2DoctorId}`, {
          headers: { 'X-Tenant-Id': tenant1Id.toString() },
        });

        expect(response.status).toBe(404);
      }
    }, 30000);

    it('should only return tenant-specific doctors in list', async () => {
      const response = await fetch(`${API_URL}/doctors`, {
        headers: { 'X-Tenant-Id': tenant1Id.toString() },
      });

      expect(response.status).toBe(200);
      const result = await response.json();

      if (result.data && result.data.length > 0) {
        expect(result.data.every((d: any) => d.tenantId === tenant1Id)).toBe(true);
      }
    }, 30000);

    it('should reject requests without tenant ID', async () => {
      const response = await fetch(`${API_URL}/doctors`, {
        headers: {

        },
      });

      expect(response.status).toBe(400);
    }, 30000);

    it('should reject requests with invalid tenant ID', async () => {
      const response = await fetch(`${API_URL}/doctors`, {
        headers: {
          'X-Tenant-Id': 'invalid',
        },
      });

      expect(response.status).toBe(400);
    }, 30000);
  });

  describe('Cross-Tenant Booking Prevention', () => {
    it('should not allow tenant A to book with tenant B resources', async () => {

      const tenant2Response = await fetch(`${API_URL}/doctors`, {
        headers: { 'X-Tenant-Id': tenant2Id.toString() },
      });
      const tenant2Data = await tenant2Response.json();

      if (tenant2Data.data && tenant2Data.data.length > 0) {
        const tenant2DoctorId = tenant2Data.data[0].id;

        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 15);
        futureDate.setHours(14, 0, 0, 0);

        const response = await fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenant1Id.toString(),
          },
          body: JSON.stringify({
            doctorId: tenant2DoctorId, // Tenant 2's doctor
            patientId: 1,
            serviceId: 1,
            roomId: 1,
            deviceIds: [],
            startsAt: futureDate.toISOString(),
            endsAt: new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString(),
          }),
        });

        expect(response.status).toBeGreaterThanOrEqual(400);
      }
    }, 30000);
  });

  describe('Availability Search Isolation', () => {
    it('should only return availability for tenant-specific doctors', async () => {
      const from = new Date();
      from.setDate(from.getDate() + 1);
      from.setHours(8, 0, 0, 0);

      const to = new Date(from);
      to.setDate(to.getDate() + 7);

      const response = await fetch(
        `${API_URL}/availability?serviceId=1&from=${from.toISOString()}&to=${to.toISOString()}`,
        {
          headers: {
            'X-Tenant-Id': tenant1Id.toString(),
          },
        },
      );

      expect(response.status).toBe(200);
      const result = await response.json();

      if (result.data && result.data.availableSlots && result.data.availableSlots.length > 0) {

        const doctorsResponse = await fetch(`${API_URL}/doctors`, {
          headers: { 'X-Tenant-Id': tenant1Id.toString() },
        });
        const doctorsData = await doctorsResponse.json();
        const tenant1DoctorIds = doctorsData.data.map((d: any) => d.id);

        const allSlotsForTenant1 = result.data.availableSlots.every((slot: any) =>
          tenant1DoctorIds.includes(slot.doctorId),
        );
        expect(allSlotsForTenant1).toBe(true);
      }
    }, 30000);
  });

  describe('Appointment Access Control', () => {
    it('should not allow tenant A to access tenant B appointments', async () => {

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 16);
      futureDate.setHours(10, 0, 0, 0);

      const createResponse = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': tenant2Id.toString(),
        },
        body: JSON.stringify({
          doctorId: 3, // Tenant 2's doctor from seed data
          patientId: 3, // Tenant 2's patient from seed data
          serviceId: 3, // Tenant 2's service from seed data
          roomId: 3, // Tenant 2's room from seed data
          deviceIds: [],
          startsAt: futureDate.toISOString(),
          endsAt: new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString(),
        }),
      });

      if (createResponse.status === 201) {
        const createResult = await createResponse.json();
        const appointmentId = createResult.data.id;

        const accessResponse = await fetch(`${API_URL}/appointments/${appointmentId}`, {
          headers: {
            'X-Tenant-Id': tenant1Id.toString(),
          },
        });

        expect(accessResponse.status).toBe(404);

        await fetch(`${API_URL}/appointments/${appointmentId}`, {
          method: 'DELETE',
          headers: { 'X-Tenant-Id': tenant2Id.toString() },
        });
      }
    }, 30000);

    it('should allow tenant to access their own appointments', async () => {

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 17);
      futureDate.setHours(11, 0, 0, 0);

      const createResponse = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': tenant1Id.toString(),
        },
        body: JSON.stringify({
          doctorId: 1,
          patientId: 1,
          serviceId: 1,
          roomId: 1,
          deviceIds: [],
          startsAt: futureDate.toISOString(),
          endsAt: new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString(),
        }),
      });

      if (createResponse.status === 201) {
        const createResult = await createResponse.json();
        const appointmentId = createResult.data.id;

        const accessResponse = await fetch(`${API_URL}/appointments/${appointmentId}`, {
          headers: {
            'X-Tenant-Id': tenant1Id.toString(),
          },
        });

        expect(accessResponse.status).toBe(200);
        const accessResult = await accessResponse.json();
        expect(accessResult.data.id).toBe(appointmentId);
        expect(accessResult.data.tenantId).toBe(tenant1Id);

        await fetch(`${API_URL}/appointments/${appointmentId}`, {
          method: 'DELETE',
          headers: { 'X-Tenant-Id': tenant1Id.toString() },
        });
      }
    }, 30000);
  });
});
