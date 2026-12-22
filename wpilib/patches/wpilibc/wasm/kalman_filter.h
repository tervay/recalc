#pragma once

#include <Eigen/Cholesky>
#include <format>
#include <stdexcept>
#include <string>

#include "wpi/math/fmt/Eigen.hpp"
#include "wpi/math/linalg/DARE.hpp"
#include "wpi/math/linalg/EigenCore.hpp"
#include "wpi/math/system/Discretization.hpp"
#include "wpi/math/system/LinearSystem.hpp"
#include "wpi/math/util/StateSpaceUtil.hpp"
#include "wpi/units/time.hpp"
#include "wpi/util/array.hpp"

// Discretizes A and the process noise covariance Q without losing precision on
// stiff plants.
//
// WPILib's DiscretizeAQ (Van Loan) exponentiates [[-A, Q], [0, Aᵀ]]·dt. For a
// stable pole λ, the -A block grows like e^(|λ|·dt), and recovering Q_d then
// cancels away about that many bits: the relative error is roughly
// eps·e^(|λ|·dt). Near |λ|·dt ≈ 40 Q_d is wrong by percent while still passing
// DARE's positive semidefinite check; past ≈ 50 it is garbage. A high reduction
// on a light elevator at a 20 ms loop reaches |λ|·dt in the hundreds.
//
// Q_d(T) = ∫₀ᵀ e^(Aτ) Q e^(Aᵀτ) dτ obeys Q_d(2h) = Q_d(h) + A_d(h) Q_d(h)
// A_d(h)ᵀ. So this runs Van Loan on a substep short enough to be exact to
// rounding and doubles back up to dt. Each doubling adds a congruence of a
// positive semidefinite matrix by a propagator that does not grow, so the
// result stays positive semidefinite. When dt is already short enough, no
// doubling happens and the result is identical to WPILib's.
template <int States>
void DiscretizeAQStable(const wpi::math::Matrixd<States, States>& contA,
                        const wpi::math::Matrixd<States, States>& contQ,
                        wpi::units::second_t dt,
                        wpi::math::Matrixd<States, States>* discA,
                        wpi::math::Matrixd<States, States>* discQ) {
  // Van Loan's error stays near machine precision while ‖A·h‖₁ ≤ 0.5.
  constexpr double kMaxSubstepNorm = 0.5;
  // Halving is exact in binary floating point, so the substeps sum to dt
  // exactly.
  constexpr double kHalf = 0.5;
  // Only reached for non-finite input, which DARE then rejects.
  constexpr int kMaxDoublings = 64;

  double scaledNorm =
      (contA * dt.value()).cwiseAbs().colwise().sum().maxCoeff();
  double substepSeconds = dt.value();
  int doublings = 0;
  while (scaledNorm > kMaxSubstepNorm && doublings < kMaxDoublings) {
    substepSeconds *= kHalf;
    scaledNorm *= kHalf;
    ++doublings;
  }

  wpi::math::Matrixd<States, States> propagator;
  wpi::math::Matrixd<States, States> noise;
  wpi::math::DiscretizeAQ<States>(
      contA, contQ, wpi::units::second_t{substepSeconds}, &propagator, &noise);
  for (int i = 0; i < doublings; ++i) {
    noise += (propagator * noise) * propagator.transpose();
    noise = kHalf * (noise + noise.transpose());
    propagator = propagator * propagator;
  }

  *discA = propagator;
  *discQ = noise;
}

// wpi::math::KalmanFilter with DiscretizeAQ replaced by DiscretizeAQStable,
// both in the constructor's steady-state covariance and in every Predict.
// Everything else mirrors upstream at the pinned commit (see ../wpilib.conf):
// the DARE seed for P, the Predict model step, and the Joseph-form Correct.
// Only the members the simulations use are carried over.
template <int States, int Inputs, int Outputs>
class StiffKalmanFilter {
 public:
  using StateVector = wpi::math::Vectord<States>;
  using InputVector = wpi::math::Vectord<Inputs>;
  using OutputVector = wpi::math::Vectord<Outputs>;
  using StateArray = wpi::util::array<double, States>;
  using OutputArray = wpi::util::array<double, Outputs>;
  using StateMatrix = wpi::math::Matrixd<States, States>;
  using OutputMatrix = wpi::math::Matrixd<Outputs, Outputs>;

  // Throws std::invalid_argument when DARE has no solution, with the same
  // messages as upstream.
  StiffKalmanFilter(wpi::math::LinearSystem<States, Inputs, Outputs>& plant,
                    const StateArray& stateStdDevs,
                    const OutputArray& measurementStdDevs,
                    wpi::units::second_t dt)
      : m_plant{&plant},
        m_contQ{wpi::math::CovarianceMatrix(stateStdDevs)},
        m_contR{wpi::math::CovarianceMatrix(measurementStdDevs)},
        m_dt{dt} {
    StateMatrix discA;
    StateMatrix discQ;
    DiscretizeAQStable<States>(plant.A(), m_contQ, dt, &discA, &discQ);

    const OutputMatrix discR = wpi::math::DiscretizeR<Outputs>(m_contR, dt);

    const auto& outputMatrix = plant.C();

    auto steadyStateP = wpi::math::DARE<States, Outputs>(
        discA.transpose(), outputMatrix.transpose(), discQ, discR);
    if (!steadyStateP) {
      using wpi::math::DAREError;
      const DAREError error = steadyStateP.error();
      switch (error) {
        case DAREError::QNotSymmetric:
        case DAREError::QNotPositiveSemidefinite:
          throw std::invalid_argument(
              std::format("{}\n\nQ =\n{}\n", to_string(error), discQ));
        case DAREError::RNotSymmetric:
        case DAREError::RNotPositiveDefinite:
          throw std::invalid_argument(
              std::format("{}\n\nR =\n{}\n", to_string(error), discR));
        case DAREError::ABNotStabilizable:
          throw std::invalid_argument(std::format(
              "The (A, C) pair is not detectable.\n\nA =\n{}\nC =\n{}\n", discA,
              outputMatrix));
        case DAREError::ACNotDetectable:
          throw std::invalid_argument(std::format(
              "{}\n\nA =\n{}\nQ =\n{}\n", to_string(error), discA, discQ));
      }
      throw std::invalid_argument(std::string{to_string(error)});
    }
    m_initP = steadyStateP.value();

    Reset();
  }

  [[nodiscard]] const StateMatrix& P() const { return m_P; }

  [[nodiscard]] const StateVector& Xhat() const { return m_xHat; }

  void Reset() {
    m_xHat.setZero();
    m_P = m_initP;
  }

  void Predict(const InputVector& u, wpi::units::second_t dt) {
    StateMatrix discA;
    StateMatrix discQ;
    DiscretizeAQStable<States>(m_plant->A(), m_contQ, dt, &discA, &discQ);

    m_xHat = m_plant->CalculateX(m_xHat, u, dt);

    // Pₖ₊₁⁻ = APₖ⁻Aᵀ + Q
    m_P = ((discA * m_P) * discA.transpose()) + discQ;

    m_dt = dt;
  }

  void Correct(const InputVector& u, const OutputVector& measurement) {
    const auto& outputMatrix = m_plant->C();
    const auto& feedthrough = m_plant->D();

    const OutputMatrix discR = wpi::math::DiscretizeR<Outputs>(m_contR, m_dt);

    // Sₖ₊₁ = CPₖ₊₁⁻Cᵀ + Rₖ₊₁
    const OutputMatrix innovationCovariance =
        ((outputMatrix * m_P) * outputMatrix.transpose()) + discR;

    // Kₖ₊₁ = (S \ CP)ᵀ, since S and P are symmetric.
    const wpi::math::Matrixd<States, Outputs> gain =
        innovationCovariance.ldlt().solve(outputMatrix * m_P).transpose();

    // x̂ₖ₊₁⁺ = x̂ₖ₊₁⁻ + Kₖ₊₁(y − (Cx̂ₖ₊₁⁻ + Duₖ₊₁))
    m_xHat +=
        gain * (measurement - ((outputMatrix * m_xHat) + (feedthrough * u)));

    // Joseph form, as upstream, for numerical stability.
    const StateMatrix complement =
        StateMatrix::Identity() - (gain * outputMatrix);
    m_P = ((complement * m_P) * complement.transpose()) +
          ((gain * discR) * gain.transpose());
  }

 private:
  wpi::math::LinearSystem<States, Inputs, Outputs>* m_plant;
  StateMatrix m_contQ;
  OutputMatrix m_contR;
  wpi::units::second_t m_dt;
  StateVector m_xHat;
  StateMatrix m_P;
  StateMatrix m_initP;
};
