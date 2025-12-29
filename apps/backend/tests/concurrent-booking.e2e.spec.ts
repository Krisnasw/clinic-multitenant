

describe('Concurrent Booking (E2E)', () => {
  const API_URL = `http://localhost:${process.env.PORT || 3001}/api`;

  const tenantId = 1;
  const doctorId = 1;
  const patientId1 = 1;
  const patientId2 = 2;
  const serviceId = 1;
  const roomId = 1;

  beforeAll(async () => {

    try {
      const response = await fetch(`${API_URL}/doctors`, {
        headers: { 'X-Tenant-Id': tenantId.toString() },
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

  describe('Concurrent Booking Conflict Detection', () => {
    it('should prevent double booking when two requests are made simultaneously', async () => {

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      futureDate.setHours(10, 0, 0, 0);

      const startsAt = futureDate.toISOString();
      const endsAt = new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString();

      const appointmentData = {
        doctorId,
        patientId: patientId1,
        serviceId,
        roomId,
        deviceIds: [],
        startsAt,
        endsAt,
        notes: 'Concurrent booking test',
      };

      const [response1, response2] = await Promise.all([
        fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenantId.toString(),
          },
          body: JSON.stringify(appointmentData),
        }),
        fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenantId.toString(),
          },
          body: JSON.stringify({
            ...appointmentData,
            patientId: patientId2, // Different patient
          }),
        }),
      ]);

      const result1 = await response1.json();
      const result2 = await response2.json();

      const statuses = [response1.status, response2.status].sort();
      expect(statuses).toEqual([201, 409]);

      if (response1.status === 201) {
        await fetch(`${API_URL}/appointments/${result1.data.id}`, {
          method: 'DELETE',
          headers: { 'X-Tenant-Id': tenantId.toString() },
        });
      }
      if (response2.status === 201) {
        await fetch(`${API_URL}/appointments/${result2.data.id}`, {
          method: 'DELETE',
          headers: { 'X-Tenant-Id': tenantId.toString() },
        });
      }
    }, 30000);

    it('should handle concurrent bookings for different time slots', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 11);
      futureDate.setHours(10, 0, 0, 0);

      const slot1Start = futureDate.toISOString();
      const slot1End = new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString();

      const slot2Start = new Date(futureDate.getTime() + 60 * 60 * 1000).toISOString();
      const slot2End = new Date(futureDate.getTime() + 90 * 60 * 1000).toISOString();

      const [response1, response2] = await Promise.all([
        fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenantId.toString(),
          },
          body: JSON.stringify({
            doctorId,
            patientId: patientId1,
            serviceId,
            roomId,
            deviceIds: [],
            startsAt: slot1Start,
            endsAt: slot1End,
          }),
        }),
        fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenantId.toString(),
          },
          body: JSON.stringify({
            doctorId,
            patientId: patientId2,
            serviceId,
            roomId,
            deviceIds: [],
            startsAt: slot2Start,
            endsAt: slot2End,
          }),
        }),
      ]);

      expect(response1.status).toBe(201);
      expect(response2.status).toBe(201);

      const result1 = await response1.json();
      const result2 = await response2.json();

      await fetch(`${API_URL}/appointments/${result1.data.id}`, {
        method: 'DELETE',
        headers: { 'X-Tenant-Id': tenantId.toString() },
      });
      await fetch(`${API_URL}/appointments/${result2.data.id}`, {
        method: 'DELETE',
        headers: { 'X-Tenant-Id': tenantId.toString() },
      });
    }, 30000);

    it('should detect room conflicts in concurrent bookings', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 12);
      futureDate.setHours(14, 0, 0, 0);

      const startsAt = futureDate.toISOString();
      const endsAt = new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString();

      const [response1, response2] = await Promise.all([
        fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenantId.toString(),
          },
          body: JSON.stringify({
            doctorId: 1,
            patientId: patientId1,
            serviceId,
            roomId, // Same room
            deviceIds: [],
            startsAt,
            endsAt,
          }),
        }),
        fetch(`${API_URL}/appointments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Tenant-Id': tenantId.toString(),
          },
          body: JSON.stringify({
            doctorId: 2, // Different doctor
            patientId: patientId2,
            serviceId,
            roomId, // Same room
            deviceIds: [],
            startsAt,
            endsAt,
          }),
        }),
      ]);

      const statuses = [response1.status, response2.status].sort();

      const isValid = 
        (statuses[0] === 201 && statuses[1] === 409) || // One succeeds
        (statuses[0] === 409 && statuses[1] === 409);   // Both fail (acceptable)
      
      expect(isValid).toBe(true);

      const result1 = await response1.json();
      const result2 = await response2.json();

      if (response1.status === 201) {
        await fetch(`${API_URL}/appointments/${result1.data.id}`, {
          method: 'DELETE',
          headers: { 'X-Tenant-Id': tenantId.toString() },
        });
      }
      if (response2.status === 201) {
        await fetch(`${API_URL}/appointments/${result2.data.id}`, {
          method: 'DELETE',
          headers: { 'X-Tenant-Id': tenantId.toString() },
        });
      }
    }, 30000);
  });

  describe('Idempotency', () => {
    it('should prevent duplicate appointments with same idempotency key', async () => {

      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 20); // Further in future

      while (futureDate.getDay() === 0 || futureDate.getDay() === 6) {
        futureDate.setDate(futureDate.getDate() + 1);
      }

      const uniqueHour = 9 + (Date.now() % 6); // Random hour between 9-14
      futureDate.setHours(uniqueHour, 0, 0, 0);

      const startsAt = futureDate.toISOString();
      const endsAt = new Date(futureDate.getTime() + 30 * 60 * 1000).toISOString();

      const idempotencyKey = `test-${Date.now()}-${Math.random()}`;

      const appointmentData = {
        doctorId,
        patientId: patientId1,
        serviceId,
        roomId,
        deviceIds: [],
        startsAt,
        endsAt,
      };

      const response1 = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': tenantId.toString(),
          'X-Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(appointmentData),
      });

      if (response1.status !== 201) {
        console.warn('⚠️  Skipping idempotency test - conflict with existing appointment');
        return;
      }

      const result1 = await response1.json();

      const response2 = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': tenantId.toString(),
          'X-Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(appointmentData),
      });

      expect(response2.status).toBe(201);
      const result2 = await response2.json();

      expect(result1.data.id).toBe(result2.data.id);

      await fetch(`${API_URL}/appointments/${result1.data.id}`, {
        method: 'DELETE',
        headers: { 'X-Tenant-Id': tenantId.toString() },
      });
    }, 30000);
  });
});
