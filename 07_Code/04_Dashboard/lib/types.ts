import type { LockerState } from "./protocol";
export type Device={id:string;displayName:string;online:boolean;stale:boolean;state:LockerState;remainingSeconds:number;rssi:number;lastSeen:string;firmwareVersion:string};
export type SessionInput={taskType:string;difficulty:string;energy:string;goal:string;minutes:number};
