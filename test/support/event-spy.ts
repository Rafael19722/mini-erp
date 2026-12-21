import { INestApplication } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

export interface EventSpy {
  events: object[];
  names(): string[];
  clear(): void;
  stop(): void;
}

export function spyOnEvents(app: INestApplication): EventSpy {
  const events: object[] = [];
  const subscription = app
    .get(EventBus)
    .subscribe((event: object) => events.push(event));

  return {
    events,
    names: () => events.map((event) => event.constructor.name),
    clear: () => events.splice(0, events.length),
    stop: () => subscription.unsubscribe(),
  };
}
