#include "arm_sim.h"

#include <emscripten/val.h>

#include <algorithm>
#include <catch2/catch_message.hpp>
#include <catch2/catch_test_macros.hpp>
#include <catch2/generators/catch_generators.hpp>
#include <catch2/matchers/catch_matchers.hpp>
#include <catch2/matchers/catch_matchers_floating_point.hpp>
#include <cmath>
#include <cstddef>
#include <memory>
#include <numbers>
#include <vector>

#include "dc_motor.h"
#include "wpi/math/system/DCMotor.hpp"
#include "wpi/math/system/Models.hpp"
#include "wpi/simulation/SystemcoreSim.hpp"
#include "wpi/system/RobotController.hpp"
#include "wpi/units/angle.hpp"
#include "wpi/units/length.hpp"
#include "wpi/units/moment_of_inertia.hpp"
#include "wpi/units/time.hpp"

using Catch::Matchers::WithinAbs;
using Catch::Matchers::WithinULP;

namespace {

// EfficiencyArmSim re-applies gravity itself with the same 9.80665 used by
// elevator_sim.h and feedforward_gains.h, so the sim's holding voltage matches
// the kG the arm calculator reports.
constexpr double kArmGravity = 9.80665;

// Physical configuration shared by most tests: a 1x KrakenX60 on a 100:1
// reduction swinging a 24in arm with 10 in^2*lb of inertia from horizontal to
// vertical. These mirror the values used by the TypeScript integration test in
// app/lib/math/arm.worker.test.ts so the two layers stay comparable.
constexpr double kGearing = 100.0;
constexpr double kMoi = 0.0029263965;             // 10 in^2*lb
constexpr double kArmLenMeters = 0.6096;          // 24 in
constexpr double kMinAngle = 0.0;                 // horizontal
const double kMaxAngle = std::numbers::pi / 2.0;  // vertical

wpi::math::DCMotor TestMotor() { return wpi::math::DCMotor::KrakenX60(1); }

// Mirrors the helper in
// elevator_sim_test.cc.
std::unique_ptr<DCMotorWasm> MakeMotorWasm(const wpi::math::DCMotor& motor,
                                           int numMotors) {
  return std::make_unique<DCMotorWasm>(
      motor.nominalVoltage.to<double>(), motor.stallTorque.to<double>(),
      motor.stallCurrent.to<double>(), motor.freeCurrent.to<double>(),
      motor.freeSpeed.to<double>(), numMotors);
}

// The ideal (efficiency-free) plant, rebuilt in the test so expected values can
// be derived analytically instead of hardcoded.
auto IdealPlant(double moi = kMoi, double gearing = kGearing) {
  return wpi::math::Models::AngularPositionFromPhysicalConstants(
      TestMotor(), wpi::units::kilogram_square_meter_t(moi), gearing);
}

// SimulateArm leaves SystemcoreSim's VIn wherever the battery model ended up,
// and SingleJointedArmSim::SetInputVoltage clamps its argument to it. Reset
// before any test that drives a sim directly, so results never depend on the
// order the tests happen to run in.
void ResetSupplyVoltage() {
  wpi::sim::SystemcoreSim::SetVInVoltage(wpi::units::volt_t{12.0});
}

// ---------------------------------------------------------------------------
// Parameters for SimulateArm. Defaults describe a run that comfortably reaches
// its goal: a 0-ohm battery, so the closed-form assertions below are exact
// identities rather than approximations.
// ---------------------------------------------------------------------------
struct Params {
  double gearing = kGearing;
  double momentOfInertiaKgMSquared = kMoi;
  double armLengthMeters = kArmLenMeters;
  double minAngleRadians = kMinAngle;
  double maxAngleRadians = kMaxAngle;
  double startingAngleRadians = kMinAngle;
  double statorLimitAmps = 60.0;
  double supplyLimitAmps = 90.0;
  double statorVoltageVolts = 12.0;
  double batteryResistanceOhms = 0.0;
  double batteryVoltageVolts = 12.0;
  double efficiency = 1.0;
  bool goingUp = true;
  double simTimestep = 0.001;
  int decimation = 1;
  double maxSimSeconds = 3.0;
  double batteryVoltageFilterTimeConstantSeconds = 0.1;
};

emscripten::val RunRaw(const Params& p) {
  const auto motor = MakeMotorWasm(TestMotor(), 1);
  emscripten::val result = SimulateArm(
      motor.get(), {
                       .gearing = p.gearing,
                       .momentOfInertiaKgMSquared = p.momentOfInertiaKgMSquared,
                       .armLengthMeters = p.armLengthMeters,
                       .minAngleRadians = p.minAngleRadians,
                       .maxAngleRadians = p.maxAngleRadians,
                       .startingAngleRadians = p.startingAngleRadians,
                       .statorLimitAmps = p.statorLimitAmps,
                       .supplyLimitAmps = p.supplyLimitAmps,
                       .statorVoltageVolts = p.statorVoltageVolts,
                       .batteryResistanceOhms = p.batteryResistanceOhms,
                       .batteryVoltageVolts = p.batteryVoltageVolts,
                       .efficiency = p.efficiency,
                       .goingUp = p.goingUp,
                       .simTimestep = p.simTimestep,
                       .decimation = p.decimation,
                       .maxSimSeconds = p.maxSimSeconds,
                       .batteryVoltageFilterTimeConstantSeconds =
                           p.batteryVoltageFilterTimeConstantSeconds,
                   });
  return result;
}

int Length(const emscripten::val& v) { return v["length"].as<int>(); }

std::vector<ArmSimStateInternal> ToRows(const emscripten::val& v) {
  std::vector<ArmSimStateInternal> rows;
  const int n = Length(v);
  rows.reserve(n);
  for (int i = 0; i < n; ++i) {
    const emscripten::val s = v[i];
    rows.push_back({
        .angleRadians = s["angleRadians"].as<double>(),
        .angularVelocityRadPerSec = s["angularVelocityRadPerSec"].as<double>(),
        .statorCurrentDrawAmps = s["statorCurrentDrawAmps"].as<double>(),
        .supplyCurrentDrawAmps = s["supplyCurrentDrawAmps"].as<double>(),
        .timeSeconds = s["timeSeconds"].as<double>(),
        .batteryVoltageVolts = s["batteryVoltageVolts"].as<double>(),
        .motorAppliedVoltageVolts = s["motorAppliedVoltageVolts"].as<double>(),
        .motorRpm = s["motorRpm"].as<double>(),
        .energyJoules = s["energyJoules"].as<double>(),
        .success = s["success"].as<bool>(),
    });
  }
  return rows;
}

std::vector<ArmSimStateInternal> Simulate(const Params& p) {
  return ToRows(RunRaw(p));
}

// Converts an arm angular velocity to the reported motor shaft RPM. SimulateArm
// reports a magnitude (see the std::abs at arm_sim.h), unlike the flywheel and
// elevator, because the arm is the only mechanism that runs in both directions.
double ToMotorRpm(double armRadPerSec, double gearing = kGearing) {
  return std::abs(armRadPerSec) * gearing * 60.0 / (2.0 * std::numbers::pi);
}

// Free-swings an unpowered arm for one timestep from rest and returns the
// resulting velocity. Travel limits are set far away so neither one clamps.
double UnpoweredVelocityAfterOneStep(wpi::units::radian_t startingAngle,
                                     wpi::units::meter_t armLength,
                                     wpi::units::second_t dt,
                                     wpi::units::kilogram_square_meter_t moi =
                                         wpi::units::kilogram_square_meter_t{
                                             kMoi}) {
  ResetSupplyVoltage();
  EfficiencyArmSim sim(TestMotor(),
                       {
                           .gearing = kGearing,
                           .momentOfInertiaKgMSquared = moi.value(),
                           .armLengthMeters = armLength.value(),
                           .minAngleRadians = -10.0,
                           .maxAngleRadians = 10.0,
                           .startingAngleRadians = startingAngle.value(),
                           .efficiency = 1.0,
                       });
  sim.SetInputVoltage(wpi::units::volt_t(0.0));
  sim.Update(dt);
  return sim.GetVelocity().to<double>();
}

// Closed-form solution of vdot = A11*v + G with v(0) = 0, where G is the
// constant gravitational angular acceleration:
//   v(t) = (G / A11) * (exp(A11*t) - 1)
// Valid while the angle barely moves, so cos(theta) stays effectively constant.
double ExpectedUnpoweredVelocity(wpi::units::radian_t startingAngle,
                                 wpi::units::meter_t armLength,
                                 wpi::units::second_t dt,
                                 wpi::units::kilogram_square_meter_t moi =
                                     wpi::units::kilogram_square_meter_t{
                                         kMoi}) {
  const double a11 = IdealPlant(moi.value()).A()(1, 1);
  const double gravity =
      -kArmGravity / armLength.value() * std::cos(startingAngle.value());
  return (gravity / a11) * (std::exp(a11 * dt.value()) - 1.0);
}

// Runs a gravity-free arm (arm length 0 disables the gravity term) at a fixed
// voltage long enough to reach steady state, and returns the terminal velocity.
// The plant's time constant is -1/A(1,1) ~ 26 us, so 2 s is far past settling.
double SteadyStateArmVelocity(double efficiency, wpi::units::volt_t voltage) {
  ResetSupplyVoltage();
  EfficiencyArmSim sim(TestMotor(), {
                                        .gearing = kGearing,
                                        .momentOfInertiaKgMSquared = kMoi,
                                        .armLengthMeters = 0.0,
                                        .minAngleRadians = -1000.0,
                                        .maxAngleRadians = 1000.0,
                                        .startingAngleRadians = 0.0,
                                        .efficiency = efficiency,
                                    });
  sim.SetInputVoltage(voltage);
  for (int i = 0; i < 2000; ++i) {
    sim.Update(wpi::units::second_t(1e-3));
  }
  return sim.GetVelocity().to<double>();
}

}  // namespace

// ============================================================================
// Harness
// ============================================================================

// Systemcore sim data is usable after EnsureHalInitialized (see hal_init.h).
// Production SimulateArm calls the same helper. Without it, SetVInVoltage
// writes through a null SimSystemcoreData into the Wasm null page.
TEST_CASE("ArmSimHarness: SystemcoreVoltageIsReadableAfterHalInit",
          "[ArmSimHarness]") {
  wpi::sim::SystemcoreSim::SetVInVoltage(wpi::units::volt_t{12.0});
  CHECK_THAT(wpi::RobotController::GetBatteryVoltage().to<double>(),
             WithinAbs(12.0, 1e-9));
}

// ============================================================================
// EfficiencyArmSim: gravity
//
// EfficiencyArmSim passes simulateGravity=false to its base and re-applies
// gravity inside UpdateX, because replacing UpdateX wholesale would otherwise
// drop the base class's gravity term entirely. The model is a point mass at
// the arm length, matching the calculator's J = m * L^2 and kG = m * g * L / J:
// alpha = -g * cos(theta) / L.
//
// Driven through the public API (SetInputVoltage / Update / GetVelocity) rather
// than the protected UpdateX, so these test behavior rather than
// implementation.
// ============================================================================

// A horizontal arm has cos(0) = 1, so it sees the full gravitational torque.
// The step is 1 us rather than the 10 us used by the ratio tests below: with a
// plant time constant of ~26 us, RKDP's local truncation error at 10 us is
// ~4e-6 relative, which would swamp the 1e-6 tolerance. Ratio tests cancel that
// error out; this absolute comparison cannot.
TEST_CASE("EfficiencyArmGravity: HorizontalArmFallsAtFullGravity",
          "[EfficiencyArmGravity]") {
  const double dt = 1e-6;
  const double expected = ExpectedUnpoweredVelocity(
      wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
      wpi::units::second_t{dt});
  INFO("a horizontal arm must fall");
  REQUIRE(expected < 0.0);

  CHECK_THAT(UnpoweredVelocityAfterOneStep(wpi::units::radian_t{0.0},
                                           wpi::units::meter_t{kArmLenMeters},
                                           wpi::units::second_t{dt}),
             WithinAbs(expected, std::abs(expected) * 1e-6));
}

// A vertical arm has cos(pi/2) = 0, so the gravity term vanishes.
// std::numbers::pi / 2 is not exactly pi/2 in double precision -- its cosine
// is 6.1e-17 rather than 0
// -- so the residual velocity is ~1e-20 instead of a hard zero. Comparing
// against the horizontal case pins that the model uses cos, not sin: a
// sin-based term would be maximal here rather than negligible.
TEST_CASE("EfficiencyArmGravity: VerticalArmHasNoGravityTorque",
          "[EfficiencyArmGravity]") {
  const double dt = 1e-5;
  const double horizontal = UnpoweredVelocityAfterOneStep(
      wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
      wpi::units::second_t{dt});
  INFO("a horizontal arm must fall");
  REQUIRE(horizontal < 0.0);

  CHECK(std::abs(UnpoweredVelocityAfterOneStep(
            wpi::units::radian_t{std::numbers::pi / 2.0},
            wpi::units::meter_t{kArmLenMeters}, wpi::units::second_t{dt})) <
        std::abs(horizontal) * 1e-12);
}

// The `if (m_armLenMeters > 0.0)` branch exists to avoid dividing by zero. A
// zero-length arm must therefore produce no gravity at all -- not an infinity,
// not a NaN. This is why SimulateArm deliberately does not guard arm length.
TEST_CASE("EfficiencyArmGravity: ZeroArmLengthDisablesGravity",
          "[EfficiencyArmGravity]") {
  const double v = UnpoweredVelocityAfterOneStep(wpi::units::radian_t{0.0},
                                                 wpi::units::meter_t{0.0},
                                                 wpi::units::second_t{1e-5});
  CHECK(std::isfinite(v));
  CHECK_THAT(v, WithinULP(0.0, 4));
}

// The branch tests `> 0.0`, not `!= 0.0`, so a negative length disables gravity
// rather than flipping its sign.
TEST_CASE("EfficiencyArmGravity: NegativeArmLengthAlsoDisablesGravity",
          "[EfficiencyArmGravity]") {
  const double v = UnpoweredVelocityAfterOneStep(wpi::units::radian_t{0.0},
                                                 wpi::units::meter_t{-0.5},
                                                 wpi::units::second_t{1e-5});
  CHECK(std::isfinite(v));
  CHECK_THAT(v, WithinULP(0.0, 4));
}

// Gravity must scale with cos(angle), not sin(angle) and not a constant. The
// velocity is exactly linear in the gravity term over one step, so the ratio
// v(theta)/v(0) isolates cos(theta) independently of the integrator's local
// truncation error. It is only approximately independent -- unlike the
// elevator's equivalent -- because the arm's gravity term depends on the state,
// so a very short step is used to keep the angle effectively constant.
TEST_CASE("GravityAngleScalingTest: VelocityRatioTracksCosineOfAngle",
          "[GravityAngleScalingTest]") {
  const double angle =
      GENERATE(0.0, std::numbers::pi / 6.0, std::numbers::pi / 4.0,
               std::numbers::pi / 3.0, std::numbers::pi / 2.0);
  CAPTURE(angle);
  const double dt = 1e-5;
  const double horizontal = UnpoweredVelocityAfterOneStep(
      wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
      wpi::units::second_t{dt});
  INFO("a horizontal arm must fall");
  REQUIRE(horizontal < 0.0);

  CHECK_THAT(UnpoweredVelocityAfterOneStep(wpi::units::radian_t{angle},
                                           wpi::units::meter_t{kArmLenMeters},
                                           wpi::units::second_t{dt}) /
                 horizontal,
             WithinAbs(std::cos(angle), 1e-6));
}

// The point-mass model puts no moment of inertia in the gravity term:
// alpha = -g * cos(theta) / L is the same for a heavy arm and a light
// one. Inertia still enters A11, so the resulting velocities differ -- the
// assertion is that each matches its own closed form built from the SAME
// gravity term.
TEST_CASE("EfficiencyArmGravity: GravityIsIndependentOfMomentOfInertia",
          "[EfficiencyArmGravity]") {
  const double dt = 1e-6;  // see HorizontalArmFallsAtFullGravity
  const double heavyMoi = 4.0 * kMoi;

  const double lightExpected = ExpectedUnpoweredVelocity(
      wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
      wpi::units::second_t{dt});
  const double heavyExpected = ExpectedUnpoweredVelocity(
      wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
      wpi::units::second_t{dt}, wpi::units::kilogram_square_meter_t{heavyMoi});
  INFO("inertia must still affect A11");
  REQUIRE(lightExpected != heavyExpected);

  CHECK_THAT(UnpoweredVelocityAfterOneStep(wpi::units::radian_t{0.0},
                                           wpi::units::meter_t{kArmLenMeters},
                                           wpi::units::second_t{dt}),
             WithinAbs(lightExpected, std::abs(lightExpected) * 1e-6));
  CHECK_THAT(UnpoweredVelocityAfterOneStep(
                 wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
                 wpi::units::second_t{dt},
                 wpi::units::kilogram_square_meter_t{heavyMoi}),
             WithinAbs(heavyExpected, std::abs(heavyExpected) * 1e-6));
}

// alpha is inversely proportional to L, and inertia is unchanged here, so A11
// is identical between the two runs and the ratio is exactly 1/2.
TEST_CASE("EfficiencyArmGravity: GravityScalesInverselyWithArmLength",
          "[EfficiencyArmGravity]") {
  const double dt = 1e-5;
  const double shortArm = UnpoweredVelocityAfterOneStep(
      wpi::units::radian_t{0.0}, wpi::units::meter_t{kArmLenMeters},
      wpi::units::second_t{dt});
  REQUIRE(shortArm < 0.0);

  CHECK_THAT(
      UnpoweredVelocityAfterOneStep(wpi::units::radian_t{0.0},
                                    wpi::units::meter_t{2.0 * kArmLenMeters},
                                    wpi::units::second_t{dt}) /
          shortArm,
      WithinAbs(0.5, 1e-6));
}

// ============================================================================
// EfficiencyArmSim: efficiency
//
// Run with an arm length of 0 so gravity is off and the steady state has a
// closed form.
// ============================================================================

// Efficiency models a lossy gearbox: the delivered output torque is
// efficiency * Kt * I, with I = (u - backEmf) / R. Scaling the whole
// motor-side row by efficiency therefore scales A and B alike, and the two
// cancel at steady state -- top speed is a property of the back-EMF balance,
// not of the gearbox losses. This test and
// LowerEfficiencyReducesInitialAcceleration below are a pair: this one pins
// that efficiency cancels at steady state, that one pins that efficiency is
// applied at all.
TEST_CASE("EfficiencyArm: SteadyStateIsIndependentOfEfficiency",
          "[EfficiencyArm]") {
  const double voltage = 6.0;
  const auto plant = IdealPlant();
  const double expected = -plant.B()(1, 0) * voltage / plant.A()(1, 1);

  CHECK_THAT(SteadyStateArmVelocity(0.5, wpi::units::volt_t{voltage}),
             WithinAbs(expected, std::abs(expected) * 1e-6));
}

TEST_CASE("EfficiencyArm: HalvingEfficiencyLeavesSteadyStateVelocity",
          "[EfficiencyArm]") {
  const double full = SteadyStateArmVelocity(1.0, wpi::units::volt_t{6.0});
  REQUIRE(full > 0.0);
  CHECK_THAT(SteadyStateArmVelocity(0.5, wpi::units::volt_t{6.0}) / full,
             WithinAbs(1.0, 1e-6));
}

TEST_CASE("EfficiencyArm: LowerEfficiencyReducesInitialAcceleration",
          "[EfficiencyArm]") {
  // From rest the back-EMF term is zero, so the first step isolates the motor
  // torque: v(dt) is proportional to efficiency. The integrator's intermediate
  // stages do see a nonzero velocity, and that back-EMF is itself scaled by
  // efficiency, leaving an O(dt * |A11|) residual on the ratio -- hence the
  // small dt and the relative rather than exact tolerance. This arm's A11 is
  // ~ -38000, so dt has to be very small for that residual to clear.
  const double dt = 1e-9;
  ResetSupplyVoltage();
  EfficiencyArmSim full(TestMotor(), {
                                         .gearing = kGearing,
                                         .momentOfInertiaKgMSquared = kMoi,
                                         .armLengthMeters = 0.0,
                                         .minAngleRadians = -10.0,
                                         .maxAngleRadians = 10.0,
                                         .startingAngleRadians = 0.0,
                                         .efficiency = 1.0,
                                     });
  EfficiencyArmSim half(TestMotor(), {
                                         .gearing = kGearing,
                                         .momentOfInertiaKgMSquared = kMoi,
                                         .armLengthMeters = 0.0,
                                         .minAngleRadians = -10.0,
                                         .maxAngleRadians = 10.0,
                                         .startingAngleRadians = 0.0,
                                         .efficiency = 0.5,
                                     });
  full.SetInputVoltage(wpi::units::volt_t(6.0));
  half.SetInputVoltage(wpi::units::volt_t(6.0));
  full.Update(wpi::units::second_t(dt));
  half.Update(wpi::units::second_t(dt));

  CHECK_THAT(half.GetVelocity().to<double>() / full.GetVelocity().to<double>(),
             WithinAbs(0.5, 1e-3));
}

// The other half of the contract: efficiency multiplies A as well as B, so
// coasting to a stop at u = 0 is slowed by exactly the same factor. Without
// the A scaling the decay would be efficiency-invariant and the steady-state
// test above would pass for the wrong reason. Coasting removes the B term
// entirely, leaving the exact solution v(dt) = v0 * exp(efficiency*A11*dt).
// Arm length is 0 so gravity contributes nothing.
TEST_CASE("EfficiencyArm: EfficiencyScalesTheBackEmfDecay", "[EfficiencyArm]") {
  const double dt = 1e-6;
  const double v0 = 1.0;
  const double a11 = IdealPlant().A()(1, 1);

  const auto decayRatio = [&](double efficiency) {
    ResetSupplyVoltage();
    EfficiencyArmSim sim(TestMotor(), {
                                          .gearing = kGearing,
                                          .momentOfInertiaKgMSquared = kMoi,
                                          .armLengthMeters = 0.0,
                                          .minAngleRadians = -10.0,
                                          .maxAngleRadians = 10.0,
                                          .startingAngleRadians = 0.0,
                                          .efficiency = efficiency,
                                      });
    sim.SetState(wpi::math::Vectord<2>{0.0, v0});
    sim.SetInputVoltage(wpi::units::volt_t(0.0));
    sim.Update(wpi::units::second_t(dt));
    return sim.GetVelocity().to<double>() / v0;
  };

  CHECK_THAT(decayRatio(1.0), WithinAbs(std::exp(a11 * dt), 1e-9));
  CHECK_THAT(decayRatio(0.5), WithinAbs(std::exp(0.5 * a11 * dt), 1e-9));
}

// Gravity is applied outside the efficiency scale: a gearbox does not make
// gravity weaker. Asserting the closed-form initial acceleration at both
// efficiencies pins that directly. Comparing the two sims against each other
// would not: once the arm has any velocity at all, the back-EMF damping that
// resists the fall is itself efficiency-scaled, so a lossier gearbox brakes a
// back-driven arm less and the two runs legitimately diverge over a finite
// step. dt is small enough that this second-order damping stays under the
// tolerance.
TEST_CASE("EfficiencyArm: EfficiencyDoesNotAffectGravity", "[EfficiencyArm]") {
  const double dt = 1e-9;
  const double expectedAlpha = -kArmGravity / kArmLenMeters;

  const auto initialAlpha = [&](double efficiency) {
    ResetSupplyVoltage();
    EfficiencyArmSim sim(TestMotor(), {
                                          .gearing = kGearing,
                                          .momentOfInertiaKgMSquared = kMoi,
                                          .armLengthMeters = kArmLenMeters,
                                          .minAngleRadians = -10.0,
                                          .maxAngleRadians = 10.0,
                                          .startingAngleRadians = 0.0,
                                          .efficiency = efficiency,
                                      });
    sim.SetInputVoltage(wpi::units::volt_t(0.0));
    sim.Update(wpi::units::second_t(dt));
    return sim.GetVelocity().to<double>() / dt;
  };

  CHECK_THAT(initialAlpha(1.0),
             WithinAbs(expectedAlpha, std::abs(expectedAlpha) * 1e-3));
  CHECK_THAT(initialAlpha(0.25),
             WithinAbs(expectedAlpha, std::abs(expectedAlpha) * 1e-3));
}

// ============================================================================
// EfficiencyArmSim: travel limits
// ============================================================================

TEST_CASE("EfficiencyArmLimits: LowerLimitPinsAngleAndZeroesVelocity",
          "[EfficiencyArmLimits]") {
  ResetSupplyVoltage();
  EfficiencyArmSim sim(TestMotor(), {
                                        .gearing = kGearing,
                                        .momentOfInertiaKgMSquared = kMoi,
                                        .armLengthMeters = kArmLenMeters,
                                        .minAngleRadians = 0.0,
                                        .maxAngleRadians = 2.0,
                                        .startingAngleRadians = 0.01,
                                        .efficiency = 1.0,
                                    });
  sim.SetInputVoltage(wpi::units::volt_t(-12.0));
  for (int i = 0; i < 50; ++i) {
    sim.Update(wpi::units::second_t(1e-3));
  }

  // UpdateX returns the literal {m_minAngleRad, 0.0}, so both are exact.
  CHECK_THAT(sim.GetAngle().to<double>(), WithinULP(0.0, 4));
  CHECK_THAT(sim.GetVelocity().to<double>(), WithinULP(0.0, 4));
}

TEST_CASE("EfficiencyArmLimits: UpperLimitPinsAngleAndZeroesVelocity",
          "[EfficiencyArmLimits]") {
  ResetSupplyVoltage();
  EfficiencyArmSim sim(TestMotor(), {
                                        .gearing = kGearing,
                                        .momentOfInertiaKgMSquared = kMoi,
                                        .armLengthMeters = kArmLenMeters,
                                        .minAngleRadians = 0.0,
                                        .maxAngleRadians = 2.0,
                                        .startingAngleRadians = 1.99,
                                        .efficiency = 1.0,
                                    });
  sim.SetInputVoltage(wpi::units::volt_t(12.0));
  for (int i = 0; i < 50; ++i) {
    sim.Update(wpi::units::second_t(1e-3));
  }

  CHECK_THAT(sim.GetAngle().to<double>(), WithinULP(2.0, 4));
  CHECK_THAT(sim.GetVelocity().to<double>(), WithinULP(0.0, 4));
}

// The limit predicates are inclusive (`angle <= minAngle`), which is what makes
// SimulateArm return an empty array when it starts already at its goal.
TEST_CASE("EfficiencyArmLimits: LimitPredicatesAreInclusiveAtConstruction",
          "[EfficiencyArmLimits]") {
  ResetSupplyVoltage();
  const EfficiencyArmSim atLower(TestMotor(),
                                 {
                                     .gearing = kGearing,
                                     .momentOfInertiaKgMSquared = kMoi,
                                     .armLengthMeters = kArmLenMeters,
                                     .minAngleRadians = 0.0,
                                     .maxAngleRadians = 2.0,
                                     .startingAngleRadians = 0.0,
                                     .efficiency = 1.0,
                                 });
  CHECK(atLower.HasHitLowerLimit());
  CHECK_FALSE(atLower.HasHitUpperLimit());

  const EfficiencyArmSim atUpper(TestMotor(),
                                 {
                                     .gearing = kGearing,
                                     .momentOfInertiaKgMSquared = kMoi,
                                     .armLengthMeters = kArmLenMeters,
                                     .minAngleRadians = 0.0,
                                     .maxAngleRadians = 2.0,
                                     .startingAngleRadians = 2.0,
                                     .efficiency = 1.0,
                                 });
  CHECK(atUpper.HasHitUpperLimit());
  CHECK_FALSE(atUpper.HasHitLowerLimit());
}

// ============================================================================
// SimulateArm: degenerate inputs
//
// Every degenerate input returns an empty array rather than throwing, hanging,
// or trapping, matching the contract already established by elevator_sim.h.
// ============================================================================

// DecimateToJsArray computes `i % decimation`. Integer modulo by zero is a wasm
// trap, not a C++ exception, so the try/catch in SimulateArm cannot intercept
// it -- an unguarded 0 would abort the whole worker.
TEST_CASE("SimulateArmGuards: ZeroDecimationReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.decimation = 0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeDecimationReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.decimation = -1;
  CHECK(Length(RunRaw(p)) == 0);
}

// A non-positive timestep never advances `timestamp`, so the maxSimSeconds
// break is unreachable, and Update(0s) never moves the arm, so the goal limit
// is never reached. That is an infinite loop, which no try/catch can recover
// from.
TEST_CASE("SimulateArmGuards: ZeroSimTimestepReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.simTimestep = 0.0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeSimTimestepReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.simTimestep = -0.001;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: ZeroMaxSimSecondsReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.maxSimSeconds = 0.0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeMaxSimSecondsReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.maxSimSeconds = -1.0;
  CHECK(Length(RunRaw(p)) == 0);
}

// Models::AngularPositionFromPhysicalConstants throws std::domain_error for a
// non-positive gearing. Guarding avoids console spam from the optimizer grid.
TEST_CASE("SimulateArmGuards: ZeroGearingReturnsEmpty", "[SimulateArmGuards]") {
  Params p;
  p.gearing = 0.0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeGearingReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.gearing = -2.0;
  CHECK(Length(RunRaw(p)) == 0);
}

// Same factory throws "J must be greater than zero."
TEST_CASE("SimulateArmGuards: ZeroMomentOfInertiaReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.momentOfInertiaKgMSquared = 0.0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeMomentOfInertiaReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.momentOfInertiaKgMSquared = -0.001;
  CHECK(Length(RunRaw(p)) == 0);
}

// A zero-efficiency mechanism is physically inert: the (efficiency - 1) * B * u
// correction exactly cancels the motor torque, so the arm would otherwise hang
// at its lower limit for the full maxSimSeconds producing a flat, useless
// trace.
TEST_CASE("SimulateArmGuards: ZeroEfficiencyReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.efficiency = 0.0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeEfficiencyReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.efficiency = -0.5;
  CHECK(Length(RunRaw(p)) == 0);
}

// ClampVoltageForCurrentLimits ends with std::clamp(x, -vSupply, vSupply).
// A negative supply voltage makes that lo > hi, which is undefined behavior.
TEST_CASE("SimulateArmGuards: ZeroBatteryVoltageReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.batteryVoltageVolts = 0.0;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: NegativeBatteryVoltageReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.batteryVoltageVolts = -12.0;
  CHECK(Length(RunRaw(p)) == 0);
}

// An inverted travel range makes SingleJointedArmSim::SetState call
// std::clamp(angle, min, max) with lo > hi, which is undefined behavior. The
// guard is behavior-preserving: both limit predicates are already true in this
// configuration, so the loop never ran and the result was already empty.
TEST_CASE("SimulateArmGuards: MaxAngleBelowMinAngleReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.minAngleRadians = 1.0;
  p.maxAngleRadians = 0.5;
  p.startingAngleRadians = 0.75;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmGuards: EqualMinAndMaxAngleReturnsEmpty",
          "[SimulateArmGuards]") {
  Params p;
  p.minAngleRadians = 1.0;
  p.maxAngleRadians = 1.0;
  p.startingAngleRadians = 1.0;
  CHECK(Length(RunRaw(p)) == 0);
}

// Arm length is deliberately NOT guarded: SimulateArm never divides by it, and
// EfficiencyArmSim's own `> 0.0` branch turns gravity off cleanly. A
// zero-length arm is a gravity-free arm, not an error. Pinned so nobody
// "helpfully" adds a guard here later.
TEST_CASE("SimulateArmGuards: ZeroArmLengthStillSimulates",
          "[SimulateArmGuards]") {
  Params p;
  p.armLengthMeters = 0.0;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(std::isfinite(rows[i].angleRadians));
    CHECK(std::isfinite(rows[i].angularVelocityRadPerSec));
  }
}

TEST_CASE("SimulateArmGuards: NegativeArmLengthStillSimulates",
          "[SimulateArmGuards]") {
  Params p;
  p.armLengthMeters = -0.5;
  CHECK(Length(RunRaw(p)) > 0);
}

// The public entry point must convert numerical failures into an empty array
// rather than letting an exception escape and abort the worker. This config
// passes every guard, keeping the try/catch path reachable.
TEST_CASE("SimulateArmGuards: HostileButValidInputDoesNotThrow",
          "[SimulateArmGuards]") {
  Params p;
  p.efficiency = 1e-12;
  p.maxSimSeconds = 0.05;
  emscripten::val result = emscripten::val::undefined();
  CHECK_NOTHROW(result = RunRaw(p));
  CHECK(Length(result) > 0);
}

// ============================================================================
// SimulateArm: nominal trajectory
// ============================================================================

TEST_CASE(
    "SimulateArmTrajectory: GoingUpDrivesTowardMaxAngleWithPositiveVoltage",
    "[SimulateArmTrajectory]") {
  Params p;
  p.goingUp = true;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  CHECK(rows.back().success);
  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(rows[i].motorAppliedVoltageVolts > 0.0);
  }
  for (size_t i = 1; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(rows[i].angleRadians > rows[i - 1].angleRadians);
  }
}

TEST_CASE(
    "SimulateArmTrajectory: GoingDownDrivesTowardMinAngleWithNegativeVoltage",
    "[SimulateArmTrajectory]") {
  Params p;
  p.goingUp = false;
  p.startingAngleRadians = kMaxAngle;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  CHECK(rows.back().success);
  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(rows[i].motorAppliedVoltageVolts < 0.0);
  }
  for (size_t i = 1; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(rows[i].angleRadians < rows[i - 1].angleRadians);
  }
}

// The push is guarded by `if (!isAtGoal())`, so the iteration that actually
// reaches the limit is dropped. The reported trajectory therefore always stops
// one timestep short of the goal and never reports the limit angle itself.
TEST_CASE("SimulateArmTrajectory: FinalAtLimitStateIsNeverRecorded",
          "[SimulateArmTrajectory]") {
  Params p;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);
  REQUIRE(rows.back().success);

  CHECK(rows.back().angleRadians < kMaxAngle);

  double maxAbsVelocity = 0.0;
  for (const auto& row : rows) {
    maxAbsVelocity =
        std::max(maxAbsVelocity, std::abs(row.angularVelocityRadPerSec));
  }
  // The gap is whatever the arm covers in the single dropped timestep.
  CHECK(kMaxAngle - rows.back().angleRadians <=
        maxAbsVelocity * p.simTimestep * 1.5);
}

// isAtGoal() is evaluated before the first iteration, and the constructor's
// SetState has already populated the output vector the limit predicates read.
TEST_CASE("SimulateArmTrajectory: StartingAtTheUpperGoalYieldsEmptyArray",
          "[SimulateArmTrajectory]") {
  Params p;
  p.goingUp = true;
  p.startingAngleRadians = kMaxAngle;
  CHECK(Length(RunRaw(p)) == 0);
}

TEST_CASE("SimulateArmTrajectory: StartingAtTheLowerGoalYieldsEmptyArray",
          "[SimulateArmTrajectory]") {
  Params p;
  p.goingUp = false;
  p.startingAngleRadians = kMinAngle;
  CHECK(Length(RunRaw(p)) == 0);
}

// success is only meaningful on the final element -- it is the one the
// simulation overwrites after the loop. Every earlier row keeps the `true` it
// was constructed with.
TEST_CASE("SimulateArmTrajectory: TruncatedRunReportsFailureOnTheLastRowOnly",
          "[SimulateArmTrajectory]") {
  Params p;
  p.maxSimSeconds = 0.01;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 1U);

  CHECK(rows.back().angleRadians < kMaxAngle);
  CHECK_FALSE(rows.back().success);
  for (size_t i = 0; i + 1 < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(rows[i].success);
  }
}

TEST_CASE("SimulateArmTrajectory: StopsAtMaxSimSeconds",
          "[SimulateArmTrajectory]") {
  Params p;
  p.maxSimSeconds = 0.01;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  CHECK(rows.back().timeSeconds <= p.maxSimSeconds + p.simTimestep);
}

TEST_CASE("SimulateArmTrajectory: TimeAdvancesByOneTimestepPerRow",
          "[SimulateArmTrajectory]") {
  Params p;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  CHECK_THAT(rows[0].timeSeconds, WithinAbs(p.simTimestep, 1e-12));
  for (size_t i = 1; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK_THAT(rows[i].timeSeconds - rows[i - 1].timeSeconds,
               WithinAbs(p.simTimestep, 1e-9));
  }
}

// Efficiency scales the motor torque, so a lossier gearbox reaches the same
// goal strictly later. The C++ mirror of arm.worker.test.ts's efficiency case.
//
// Efficiency costs acceleration, not top speed, so the difference only shows
// on an arm whose travel is dominated by the acceleration phase. The default
// arm's electrical time constant is ~26us against a 0.25s sweep -- it is at
// top speed for essentially the whole move, and both runs finish in the same
// timestep. The heavier arm here spends the whole sweep accelerating.
TEST_CASE("SimulateArmTrajectory: LowerEfficiencyTakesLonger",
          "[SimulateArmTrajectory]") {
  Params full;
  full.momentOfInertiaKgMSquared = 1.0;
  Params lossy = full;
  lossy.efficiency = 0.7;

  const auto fullRows = Simulate(full);
  const auto lossyRows = Simulate(lossy);
  REQUIRE_FALSE(fullRows.empty());
  REQUIRE_FALSE(lossyRows.empty());
  REQUIRE(lossyRows.back().success);

  CHECK(lossyRows.back().timeSeconds > fullRows.back().timeSeconds);
}

// Gravity opposes an arm on the way up and assists it on the way down, so the
// same travel takes longer upward. The default arm is far too light for that
// difference to clear numerical noise -- its motor torque outweighs gravity by
// four orders of magnitude -- so this case uses a heavy arm where gravity is a
// meaningful fraction of the available torque.
TEST_CASE(
    "SimulateArmTrajectory: GoingUpIsSlowerThanGoingDownForAGravityBoundArm",
    "[SimulateArmTrajectory]") {
  Params up;
  up.momentOfInertiaKgMSquared = 2.0;
  up.goingUp = true;
  up.startingAngleRadians = kMinAngle;

  Params down = up;
  down.goingUp = false;
  down.startingAngleRadians = kMaxAngle;

  const auto upRows = Simulate(up);
  const auto downRows = Simulate(down);
  REQUIRE_FALSE(upRows.empty());
  REQUIRE_FALSE(downRows.empty());
  REQUIRE(upRows.back().success);
  REQUIRE(downRows.back().success);

  CHECK(upRows.back().timeSeconds > downRows.back().timeSeconds);
}

// ============================================================================
// SimulateArm: post-step row coherence
//
// A row is pushed after `timestamp += simTimestep`, so every field in it must
// describe the arm at that timestamp. The angle, the velocity, and the derived
// motorRpm are therefore all read AFTER the step. (The pre-step shaft speed is
// still used for the back-EMF term feeding the voltage clamp, which is correct
// -- that clamp must act on the state at the start of the step.)
// ============================================================================

TEST_CASE("SimulateArmCoherence: MotorRpmMatchesVelocityInTheSameRow",
          "[SimulateArmCoherence]") {
  Params p;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK_THAT(
        rows[i].motorRpm,
        WithinAbs(ToMotorRpm(rows[i].angularVelocityRadPerSec, p.gearing),
                  1e-9));
  }
}

// The first row is recorded after a step has already been integrated, so the
// arm is moving and both the velocity and the RPM must be non-zero.
TEST_CASE("SimulateArmCoherence: FirstRowReportsNonZeroVelocityAndRpm",
          "[SimulateArmCoherence]") {
  Params p;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  CHECK(rows.front().angularVelocityRadPerSec > 0.0);
  CHECK(rows.front().motorRpm > 0.0);
}

// The defect this contract fixes was a velocity that described the arm BEFORE
// the step sitting next to an angle that described it AFTER. The secant
// velocity across a step must lie between the velocities reported at its two
// ends, by the mean value theorem. A velocity shifted by one row breaks the
// bracket on every accelerating step.
//
// This uses a heavy arm rather than the default one. At the default inertia the
// plant time constant is ~26 us against a 1 ms step, and RKDP does not resolve
// that: the integrated angle advances about 10% slower than the integrated
// velocity says it should, which swamps the shift being tested for. A 2 kg-m^2
// arm has a ~18 ms time constant, so the integration is accurate and the
// bracket measures the contract rather than truncation error.
TEST_CASE("SimulateArmCoherence: ReportedVelocityBracketsTheAngleSecant",
          "[SimulateArmCoherence]") {
  Params p;
  p.momentOfInertiaKgMSquared = 2.0;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  for (size_t i = 1; i < rows.size(); ++i) {
    INFO("at row " << i);
    const double secant =
        (rows[i].angleRadians - rows[i - 1].angleRadians) / p.simTimestep;
    const double lo = std::min(rows[i - 1].angularVelocityRadPerSec,
                               rows[i].angularVelocityRadPerSec);
    const double hi = std::max(rows[i - 1].angularVelocityRadPerSec,
                               rows[i].angularVelocityRadPerSec);
    CHECK(secant >= lo - 1e-6);
    CHECK(secant <= hi + 1e-6);
  }
}

// motorRpm is reported as a magnitude, so a descending arm pairs a negative
// velocity with a positive shaft speed.
TEST_CASE("SimulateArmCoherence: MotorRpmIsNonNegativeGoingDown",
          "[SimulateArmCoherence]") {
  Params p;
  p.goingUp = false;
  p.startingAngleRadians = kMaxAngle;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(rows[i].angularVelocityRadPerSec < 0.0);
    CHECK(rows[i].motorRpm > 0.0);
    CHECK_THAT(
        rows[i].motorRpm,
        WithinAbs(ToMotorRpm(rows[i].angularVelocityRadPerSec, p.gearing),
                  1e-9));
  }
}

TEST_CASE("SimulateArmCoherence: MotorRpmStaysConsistentUnderDecimation",
          "[SimulateArmCoherence]") {
  Params p;
  p.decimation = 10;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 2U);

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK_THAT(
        rows[i].motorRpm,
        WithinAbs(ToMotorRpm(rows[i].angularVelocityRadPerSec, p.gearing),
                  1e-9));
  }
}

// ============================================================================
// SimulateArm: decimation
// ============================================================================

TEST_CASE("SimulateArmDecimation: EmitsEveryNthRowPlusTheLast",
          "[SimulateArmDecimation]") {
  Params full;
  full.decimation = 1;
  Params decimated;
  decimated.decimation = 10;

  const auto fullRows = Simulate(full);
  const auto decimatedRows = Simulate(decimated);
  REQUIRE(fullRows.size() > 10U);

  const size_t n = fullRows.size();
  const size_t expected = ((n - 1) / 10) + 1 + ((n - 1) % 10 == 0 ? 0 : 1);
  CHECK(decimatedRows.size() == expected);

  // The final raw sample is always included, even off a decimation boundary.
  CHECK_THAT(decimatedRows.back().timeSeconds,
             WithinAbs(fullRows.back().timeSeconds, 1e-12));
  CHECK_THAT(decimatedRows.front().timeSeconds,
             WithinAbs(fullRows.front().timeSeconds, 1e-12));
}

// ============================================================================
// SimulateArm: current limiting
// ============================================================================

namespace {
// The voltage clamp is computed from the velocity at the START of a timestep,
// but the simulator reports current from the velocity AFTER the step. That
// one-step lag lets the reported current overshoot the limit slightly, so these
// assertions allow a small margin rather than demanding an exact bound.
constexpr double kCurrentLimitMargin = 1.05;
}  // namespace

TEST_CASE("SimulateArmCurrentLimits: StatorCurrentStaysWithinLimit",
          "[SimulateArmCurrentLimits]") {
  Params p;
  p.statorLimitAmps = 40.0;
  p.supplyLimitAmps = 1000.0;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(std::abs(rows[i].statorCurrentDrawAmps) <=
          p.statorLimitAmps * kCurrentLimitMargin);
  }
}

TEST_CASE("SimulateArmCurrentLimits: SupplyCurrentStaysWithinLimit",
          "[SimulateArmCurrentLimits]") {
  Params p;
  p.statorLimitAmps = 1000.0;
  p.supplyLimitAmps = 30.0;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(std::abs(rows[i].supplyCurrentDrawAmps) <=
          p.supplyLimitAmps * kCurrentLimitMargin);
  }
}

TEST_CASE("SimulateArmCurrentLimits: AppliedVoltageNeverExceedsSupply",
          "[SimulateArmCurrentLimits]") {
  const Params p;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK(std::abs(rows[i].motorAppliedVoltageVolts) <=
          p.batteryVoltageVolts + 1e-9);
  }
}

// ============================================================================
// SimulateArm: battery model
// ============================================================================

TEST_CASE("SimulateArmBattery: StiffBatteryHoldsNominalVoltage",
          "[SimulateArmBattery]") {
  Params p;
  p.batteryResistanceOhms = 0.0;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  for (size_t i = 0; i < rows.size(); ++i) {
    INFO("at row " << i);
    CHECK_THAT(rows[i].batteryVoltageVolts,
               WithinAbs(p.batteryVoltageVolts, 1e-9));
  }
}

TEST_CASE("SimulateArmBattery: RealBatterySagsUnderLoadButStaysPositive",
          "[SimulateArmBattery]") {
  Params p;
  p.batteryResistanceOhms = 0.015;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 1U);

  double minVoltage = p.batteryVoltageVolts;
  for (const auto& row : rows) {
    minVoltage = std::min(minVoltage, row.batteryVoltageVolts);
    CHECK(row.batteryVoltageVolts > 0.0);
  }
  CHECK(minVoltage < p.batteryVoltageVolts);
}

// The single-pole IIR filter is seeded at the nominal voltage, so the first
// sample must still be close to nominal even though the load is already
// applied. Without the filter reset the first sample would jump straight to the
// loaded voltage.
TEST_CASE("SimulateArmBattery: FilterIsSeededAtNominalVoltage",
          "[SimulateArmBattery]") {
  Params p;
  p.batteryResistanceOhms = 0.015;
  p.batteryVoltageFilterTimeConstantSeconds = 0.1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 1U);

  CHECK_THAT(rows.front().batteryVoltageVolts,
             WithinAbs(p.batteryVoltageVolts, 0.5));
}

// ============================================================================
// SimulateArm: energy accounting
// ============================================================================

// energyJoules is the running integral of supply power. With a 0-ohm battery
// the supply voltage is pinned at nominal for every step, so the per-step
// increment is an exact identity rather than an approximation. This pins the
// accumulator to the supply side (not the stator side) and to the correct
// timestep.
TEST_CASE("SimulateArmEnergy: IsTheCumulativeIntegralOfSupplyPower",
          "[SimulateArmEnergy]") {
  Params p;
  p.batteryResistanceOhms = 0.0;
  p.decimation = 1;
  const auto rows = Simulate(p);
  REQUIRE(rows.size() > 1U);

  const double firstExpected = rows.front().supplyCurrentDrawAmps *
                               p.batteryVoltageVolts * p.simTimestep;
  CHECK_THAT(rows.front().energyJoules,
             WithinAbs(firstExpected, std::abs(firstExpected) * 1e-9));

  for (size_t i = 1; i < rows.size(); ++i) {
    INFO("at row " << i);
    const double expected =
        rows[i].supplyCurrentDrawAmps * p.batteryVoltageVolts * p.simTimestep;
    CHECK_THAT(rows[i].energyJoules - rows[i - 1].energyJoules,
               WithinAbs(expected, (std::abs(expected) * 1e-9) + 1e-12));
  }
}

TEST_CASE("SimulateArmEnergy: NetEnergyIsPositiveWhenLifting",
          "[SimulateArmEnergy]") {
  Params p;
  p.goingUp = true;
  const auto rows = Simulate(p);
  REQUIRE_FALSE(rows.empty());

  CHECK(rows.back().energyJoules > 0.0);
}
