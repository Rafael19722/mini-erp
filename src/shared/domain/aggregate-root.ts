import { DomainEvent } from './domain-event.js';

export abstract class AggregateRoot {
  private recordedEvents: DomainEvent[] = [];

  protected record(event: DomainEvent): void {
    this.recordedEvents.push(event);
  }

  pullEvents(): DomainEvent[] {
    const events = this.recordedEvents;
    this.recordedEvents = [];
    return events;
  }
}
