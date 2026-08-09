from state_machine_simulator import Machine, State, Event

def main():
    sm=Machine()
    for event in [Event.BOOT_OK,Event.LID_CLOSED,Event.START,Event.LOCK_OK,Event.TIMER_DONE,Event.UNLOCK,Event.UNLOCK_OK,Event.FINISH]:
        before,after=sm.handle(event)
        print(f"{before.name} + {event.name} -> {after.name}")
    assert sm.state is State.OPEN_IDLE
    print("SOFTWARE STATE-MACHINE ACCEPTANCE: PASS")
if __name__=="__main__": main()
