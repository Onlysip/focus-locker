from __future__ import annotations

from enum import Enum, auto


class State(Enum):
    BOOT_SELF_TEST = auto()
    OPEN_IDLE = auto()
    CLOSED_READY = auto()
    LOCKING = auto()
    LOCKED_COUNTDOWN = auto()
    READY_TO_UNLOCK = auto()
    UNLOCKING = auto()
    FEEDBACK_PENDING = auto()
    ERROR = auto()
    EMERGENCY_UNLOCK = auto()


class Event(Enum):
    BOOT_OK = auto()
    BOOT_FAIL = auto()
    LID_CLOSED = auto()
    LID_OPENED = auto()
    START = auto()
    LOCK_OK = auto()
    TIMER_DONE = auto()
    UNLOCK = auto()
    UNLOCK_OK = auto()
    FINISH = auto()
    EMERGENCY = auto()


class Machine:
    def __init__(self) -> None:
        self.state = State.BOOT_SELF_TEST

    def handle(self, event: Event) -> tuple[State, State]:
        old_state = self.state

        if event is Event.EMERGENCY:
            self.state = State.EMERGENCY_UNLOCK
        elif self.state is State.BOOT_SELF_TEST:
            if event is Event.BOOT_OK:
                self.state = State.OPEN_IDLE
            elif event is Event.BOOT_FAIL:
                self.state = State.ERROR
        elif self.state is State.OPEN_IDLE and event is Event.LID_CLOSED:
            self.state = State.CLOSED_READY
        elif self.state is State.CLOSED_READY and event is Event.LID_OPENED:
            self.state = State.OPEN_IDLE
        elif self.state is State.CLOSED_READY and event is Event.START:
            self.state = State.LOCKING
        elif self.state is State.LOCKING and event is Event.LOCK_OK:
            self.state = State.LOCKED_COUNTDOWN
        elif self.state is State.LOCKED_COUNTDOWN and event is Event.TIMER_DONE:
            self.state = State.READY_TO_UNLOCK
        elif self.state is State.READY_TO_UNLOCK and event is Event.UNLOCK:
            self.state = State.UNLOCKING
        elif self.state is State.UNLOCKING and event is Event.UNLOCK_OK:
            self.state = State.FEEDBACK_PENDING
        elif self.state is State.FEEDBACK_PENDING and event is Event.FINISH:
            self.state = State.OPEN_IDLE

        return old_state, self.state


if __name__ == "__main__":
    machine = Machine()
    scenario = [
        Event.BOOT_OK,
        Event.LID_CLOSED,
        Event.START,
        Event.LOCK_OK,
        Event.TIMER_DONE,
        Event.UNLOCK,
        Event.UNLOCK_OK,
        Event.FINISH,
    ]
    for event in scenario:
        before, after = machine.handle(event)
        print(f"{before.name} + {event.name} -> {after.name}")
