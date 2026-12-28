#include "sim_util.h"

#include <emscripten/val.h>

#include <catch2/catch_test_macros.hpp>
#include <catch2/matchers/catch_matchers.hpp>
#include <catch2/matchers/catch_matchers_floating_point.hpp>
#include <cmath>
#include <functional>
#include <vector>

using Catch::Matchers::WithinAbs;

static constexpr double kTol = 1e-9;

// ============================================================================
// ClampVoltageForCurrentLimits
// ============================================================================

TEST_CASE("ClampVoltage: LooseLimits_PassThrough", "[ClampVoltage]") {
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 6.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 1000.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(6.0, kTol));
}

TEST_CASE("ClampVoltage: StatorLimitBinding_ClampsHigh", "[ClampVoltage]") {
  // maxA = 0 + 40*0.1 = 4
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 12.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(4.0, kTol));
}

TEST_CASE("ClampVoltage: SupplyLimitBinding_ClampsHigh", "[ClampVoltage]") {
  // toSqrt = 0 + 40*0.1*12 = 48  →  maxB = sqrt(48)
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 12.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 1000.0,
                 .supplyLimitAmps = 40.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(std::sqrt(48.0), kTol));
}

TEST_CASE("ClampVoltage: VAppliedInsideBounds_NoChange", "[ClampVoltage]") {
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 2.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(2.0, kTol));
}

TEST_CASE("ClampVoltage: VSupplyHardCap", "[ClampVoltage]") {
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 100.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 10000.0,
                 .supplyLimitAmps = 10000.0,
                 .vSupply = 6.0,
             }),
             WithinAbs(6.0, kTol));
}

TEST_CASE("ClampVoltage: StatorLimitBinding_ClampsLow", "[ClampVoltage]") {
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = -12.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(-4.0, kTol));
}

TEST_CASE("ClampVoltage: BackEmfShiftsStatorWindow", "[ClampVoltage]") {
  // window = [6-4, 6+4] = [2, 10]
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 12.0,
                 .vBackEmf = 6.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(10.0, kTol));
}

TEST_CASE("ClampVoltage: BothLimitsActive_StatorTighter", "[ClampVoltage]") {
  // maxA=4 (stator) < maxB=sqrt(48)≈6.93 (supply)
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 12.0,
                 .vBackEmf = 0.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 40.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(4.0, kTol));
}

TEST_CASE("ClampVoltage: ZeroStatorLimit_ClampsToBackEmf", "[ClampVoltage]") {
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 12.0,
                 .vBackEmf = 3.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 0.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(3.0, kTol));
}

TEST_CASE("ClampVoltage: VAppliedEqualsBackEmf_NoChange", "[ClampVoltage]") {
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = 5.0,
                 .vBackEmf = 5.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 40.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(5.0, kTol));
}

TEST_CASE("ClampVoltage: NegativeVAppliedWithNegativeBackEmf",
          "[ClampVoltage]") {
  // minA = -2 - 4 = -6
  CHECK_THAT(ClampVoltageForCurrentLimits({
                 .vApplied = -12.0,
                 .vBackEmf = -2.0,
                 .rOhms = 0.1,
                 .statorLimitAmps = 40.0,
                 .supplyLimitAmps = 1000.0,
                 .vSupply = 12.0,
             }),
             WithinAbs(-6.0, kTol));
}

// ============================================================================
// DecimateToJsArray
// ============================================================================

namespace {

std::vector<int> RunDecimate(const std::vector<int>& states, int decimation) {
  std::vector<int> seen;
  const auto serialize = [&](const int& s) -> emscripten::val {
    seen.push_back(s);
    return emscripten::val{};
  };
  DecimateToJsArray<int>(states, decimation, serialize);
  return seen;
}

}  // namespace

TEST_CASE("Decimate: EmptyVector", "[Decimate]") {
  CHECK(RunDecimate({}, 1).empty());
}

TEST_CASE("Decimate: SingleElement_DecimationOne", "[Decimate]") {
  CHECK(RunDecimate({42}, 1) == (std::vector<int>{42}));
}

TEST_CASE("Decimate: SingleElement_LargeDecimation", "[Decimate]") {
  CHECK(RunDecimate({42}, 10) == (std::vector<int>{42}));
}

TEST_CASE("Decimate: DecimationOne_AllEmitted", "[Decimate]") {
  CHECK(RunDecimate({10, 20, 30}, 1) == (std::vector<int>{10, 20, 30}));
}

TEST_CASE("Decimate: DecimationTwo_EvenSize_LastForced", "[Decimate]") {
  CHECK(RunDecimate({0, 1, 2, 3, 4, 5}, 2) == (std::vector<int>{0, 2, 4, 5}));
}

TEST_CASE("Decimate: DecimationTwo_OddSize_LastOnBoundary", "[Decimate]") {
  CHECK(RunDecimate({0, 1, 2, 3, 4}, 2) == (std::vector<int>{0, 2, 4}));
}

TEST_CASE("Decimate: DecimationThree_ForcedLast", "[Decimate]") {
  CHECK(RunDecimate({10, 11, 12, 13, 14}, 3) == (std::vector<int>{10, 13, 14}));
}

TEST_CASE("Decimate: DecimationThree_LastOnBoundary_NotDoubled", "[Decimate]") {
  CHECK(RunDecimate({0, 1, 2, 3, 4, 5, 6}, 3) == (std::vector<int>{0, 3, 6}));
}

TEST_CASE("Decimate: DecimationLargerThanSize", "[Decimate]") {
  CHECK(RunDecimate({100, 200}, 5) == (std::vector<int>{100, 200}));
}

TEST_CASE("Decimate: SerializerReceivesCorrectStateValues", "[Decimate]") {
  struct Point {
    double x;
    double y;
  };
  const std::vector<Point> pts = {
      {.x = 1.0, .y = 2.0},
      {.x = 3.0, .y = 4.0},
      {.x = 5.0, .y = 6.0},
      {.x = 7.0, .y = 8.0},
  };
  std::vector<double> xs_seen;

  const auto serialize = [&](const Point& p) -> emscripten::val {
    xs_seen.push_back(p.x);
    return emscripten::val{};
  };

  DecimateToJsArray<Point>(pts, 2, serialize);
  CHECK(xs_seen == (std::vector<double>{1.0, 5.0, 7.0}));
}
