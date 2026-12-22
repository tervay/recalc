#include "kalman_filter.h"

#include <Eigen/Core>
#include <catch2/catch_message.hpp>
#include <catch2/catch_test_macros.hpp>
#include <catch2/generators/catch_generators.hpp>
#include <cmath>

#include "wpi/math/estimator/KalmanFilter.hpp"
#include "wpi/math/linalg/EigenCore.hpp"
#include "wpi/math/system/Discretization.hpp"
#include "wpi/math/system/LinearSystem.hpp"
#include "wpi/units/time.hpp"

namespace {

using Matrix2 = wpi::math::Matrixd<2, 2>;

// Process noise matching the elevator sim defaults: 2 in and 40 in/s.
constexpr double kPositionStdDev = 0.0508;
constexpr double kVelocityStdDev = 1.016;

Matrix2 ContinuousQ() {
  Matrix2 Q;
  Q << kPositionStdDev * kPositionStdDev, 0.0, 0.0,
      kVelocityStdDev * kVelocityStdDev;
  return Q;
}

// The position/velocity plant every linear mechanism reduces to: x' = v,
// v' = -a·v + b·u.
Matrix2 PlantA(double a) {
  Matrix2 A;
  A << 0.0, 1.0, 0.0, -a;
  return A;
}

struct PlantCoefficients {
  double velocityPole;  // a
  double inputGain;     // b
};

wpi::math::LinearSystem<2, 1, 1> Plant(const PlantCoefficients& coefficients) {
  wpi::math::Matrixd<2, 1> B;
  B << 0.0, coefficients.inputGain;
  wpi::math::Matrixd<1, 2> C;
  C << 1.0, 0.0;
  wpi::math::Matrixd<1, 1> D;
  D << 0.0;
  return {PlantA(coefficients.velocityPole), B, C, D};
}

// Q_d = ∫₀ᵀ e^(Aτ) Q e^(Aᵀτ) dτ in closed form for A = [[0, 1], [0, -a]] and
// diagonal Q, with expm1 so the decaying terms keep full precision.
Matrix2 ClosedFormQd(double a, double T) {
  const double q1 = kPositionStdDev * kPositionStdDev;
  const double q2 = kVelocityStdDev * kVelocityStdDev;
  Matrix2 Qd;
  if (a == 0.0) {
    const double offDiagonal = (q2 * T * T) / 2.0;
    Qd << (q1 * T) + ((q2 * T * T * T) / 3.0), offDiagonal, offDiagonal, q2 * T;
    return Qd;
  }
  const double oneMinusE = -std::expm1(-a * T);         // 1 - e^(-aT)
  const double oneMinusE2 = -std::expm1(-2.0 * a * T);  // 1 - e^(-2aT)
  const double d11 = (q1 * T) + ((q2 / (a * a)) * (T - ((2.0 * oneMinusE) / a) +
                                                   (oneMinusE2 / (2.0 * a))));
  const double d12 = q2 / (2.0 * a * a) * oneMinusE * oneMinusE;
  const double d22 = q2 * oneMinusE2 / (2.0 * a);
  Qd << d11, d12, d12, d22;
  return Qd;
}

Matrix2 ClosedFormAd(double a, double T) {
  Matrix2 Ad;
  if (a == 0.0) {
    Ad << 1.0, T, 0.0, 1.0;
  } else {
    Ad << 1.0, -std::expm1(-a * T) / a, 0.0, std::exp(-a * T);
  }
  return Ad;
}

double RelativeError(const Matrix2& actual, const Matrix2& expected) {
  return (actual - expected).norm() / expected.norm();
}

// The test DARE itself applies: an LDLᵀ factorization with no negative pivot.
bool IsPositiveSemidefinite(const Matrix2& M) {
  const auto ldlt = M.ldlt();
  return ldlt.info() == Eigen::Success && (ldlt.vectorD().array() >= 0.0).all();
}

}  // namespace

// Covers the range ReCalc's elevator inputs produce, from a free integrator to
// |a|·dt = 2000. WPILib's DiscretizeAQ is percent-level wrong by |a|·dt ≈ 40
// and non-finite or indefinite beyond ≈ 50.
TEST_CASE("DiscretizeAQStable: MatchesTheClosedFormIntegral",
          "[DiscretizeAQStable]") {
  const double a = GENERATE(0.0, 1.0, 40.0, 2000.0, 100000.0);
  const double dt = GENERATE(0.001, 0.02);
  CAPTURE(a, dt, a * dt);

  Matrix2 discA;
  Matrix2 discQ;
  DiscretizeAQStable<2>(PlantA(a), ContinuousQ(), wpi::units::second_t{dt},
                        &discA, &discQ);

  CHECK(RelativeError(discQ, ClosedFormQd(a, dt)) < 1e-11);
  CHECK(RelativeError(discA, ClosedFormAd(a, dt)) < 1e-12);
  CHECK(IsPositiveSemidefinite(discQ));
}

// When dt is already short enough there is no doubling, so non-stiff plants
// keep exactly the numbers they had before.
TEST_CASE("DiscretizeAQStable: IsIdenticalToWpilibWhenNoSubstepIsNeeded",
          "[DiscretizeAQStable]") {
  const double a = GENERATE(0.0, 5.0, 20.0);
  const double dt = GENERATE(0.001, 0.005);
  CAPTURE(a, dt);

  Matrix2 stableA;
  Matrix2 stableQ;
  DiscretizeAQStable<2>(PlantA(a), ContinuousQ(), wpi::units::second_t{dt},
                        &stableA, &stableQ);
  Matrix2 wpilibA;
  Matrix2 wpilibQ;
  wpi::math::DiscretizeAQ<2>(PlantA(a), ContinuousQ(), wpi::units::second_t{dt},
                             &wpilibA, &wpilibQ);

  CHECK(stableA == wpilibA);
  CHECK(stableQ == wpilibQ);
}

// Where upstream is still accurate, the two filters must produce the same
// estimates. a = 100/s at dt = 20 ms needs substeps (|a|·dt = 2) while
// upstream's error there is still near 1e-14, so this checks the mirrored
// Predict/Correct logic, not just the discretization.
TEST_CASE("StiffKalmanFilter: MatchesWpilibKalmanFilterOnANonStiffPlant",
          "[StiffKalmanFilter]") {
  const double a = GENERATE(20.0, 100.0);
  const double dt = GENERATE(0.001, 0.02);
  CAPTURE(a, dt);

  auto plant = Plant({.velocityPole = a, .inputGain = 50.0});
  const wpi::units::second_t step{dt};
  StiffKalmanFilter<2, 1, 1> stable{
      plant, {kPositionStdDev, kVelocityStdDev}, {2.54e-5}, step};
  wpi::math::KalmanFilter<2, 1, 1> wpilib{
      plant, {kPositionStdDev, kVelocityStdDev}, {2.54e-5}, step};

  REQUIRE(RelativeError(stable.P(), wpilib.P()) < 1e-9);

  for (int k = 0; k < 200; ++k) {
    const wpi::math::Vectord<1> u{6.0 * std::sin(0.05 * k)};
    const wpi::math::Vectord<1> y{0.3 * std::sin(0.03 * k)};
    stable.Correct(u, y);
    wpilib.Correct(u, y);
    stable.Predict(u, step);
    wpilib.Predict(u, step);
  }

  CHECK((stable.Xhat() - wpilib.Xhat()).norm() <=
        1e-9 * (1.0 + wpilib.Xhat().norm()));
  CHECK(RelativeError(stable.P(), wpilib.P()) < 1e-9);
}

// The stiff plants that made upstream throw "Q was not positive semidefinite"
// must construct and keep a finite, positive semidefinite covariance.
TEST_CASE("StiffKalmanFilter: KeepsAValidCovarianceOnAStiffPlant",
          "[StiffKalmanFilter]") {
  const double a = GENERATE(4200.0, 100000.0);
  CAPTURE(a);

  auto plant = Plant({.velocityPole = a, .inputGain = 2000.0});
  const wpi::units::second_t step{0.02};
  StiffKalmanFilter<2, 1, 1> filter{
      plant, {kPositionStdDev, kVelocityStdDev}, {2.54e-5}, step};

  for (int k = 0; k < 50; ++k) {
    filter.Correct(wpi::math::Vectord<1>{1.0}, wpi::math::Vectord<1>{0.1});
    filter.Predict(wpi::math::Vectord<1>{1.0}, step);
    REQUIRE(filter.P().allFinite());
    REQUIRE(IsPositiveSemidefinite(filter.P()));
  }
  CHECK(filter.Xhat().allFinite());
}
