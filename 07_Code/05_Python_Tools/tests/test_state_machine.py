import unittest
from state_machine_simulator import Machine, State, Event

class MachineTests(unittest.TestCase):
    def test_happy_path(self):
        m=Machine()
        for e in [Event.BOOT_OK,Event.LID_CLOSED,Event.START,Event.LOCK_OK,Event.TIMER_DONE,Event.UNLOCK,Event.UNLOCK_OK,Event.FINISH]:
            m.handle(e)
        self.assertIs(m.state,State.OPEN_IDLE)

    def test_early_unlock_is_rejected(self):
        m=Machine()
        for e in [Event.BOOT_OK,Event.LID_CLOSED,Event.START,Event.LOCK_OK]: m.handle(e)
        m.handle(Event.UNLOCK)
        self.assertIs(m.state,State.LOCKED_COUNTDOWN)

    def test_emergency_is_always_reachable(self):
        m=Machine();m.handle(Event.EMERGENCY)
        self.assertIs(m.state,State.EMERGENCY_UNLOCK)

if __name__=="__main__": unittest.main()
