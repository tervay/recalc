#pragma once

#include <mutex>

namespace wpi::hal::init {
void InitializeSystemcoreData();
}

// WPILib's HALSIM_* Systemcore setters (and ElevatorSim::SetInputVoltage via
// RobotController::GetBatteryVoltage) dereference SimSystemcoreData without
// calling CheckInit(). Touching them before the pointer is set writes into
// the Wasm null page — overwriting Emscripten's stack cookie at address 8
// and aborting on exit under ASSERTIONS.
//
// Do NOT call HAL_Initialize here: under Emscripten it tries to start
// threads (DriverStation / notifiers) and throws
// "thread constructor failed: Not supported". Only the Systemcore sim data
// store is required for voltage get/set and ElevatorSim clamping.
inline void EnsureHalInitialized() {
  static std::once_flag once;
  std::call_once(once, wpi::hal::init::InitializeSystemcoreData);
}
