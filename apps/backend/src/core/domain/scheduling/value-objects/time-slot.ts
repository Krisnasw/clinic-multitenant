export class TimeSlot {
  constructor(
    public readonly start: Date,
    public readonly end: Date,
  ) {
    if (start >= end) {
      throw new Error('Start time must be before end time');
    }
  }
}
