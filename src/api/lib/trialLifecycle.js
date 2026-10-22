// Dates come from verified Stripe events.
export function trialLifecycleUpdate(subscription, event) {
  const update = {
    $min: {},
    $set: {},
  };

  const eventAt = new Date(event.created * 1000);

  if (subscription.trial_start) {
    update.$min.trialStartedAt =
      new Date(subscription.trial_start * 1000);
  }

  if (subscription.trial_end) {
    update.$set.trialEndsAt =
      new Date(subscription.trial_end * 1000);

    update.$set.trialLifecycleEventAt = eventAt;
  }

  if (subscription.cancel_at_period_end) {
    update.$min.cancellationRequestedAt = eventAt;
  }

  if (event.type === "customer.subscription.deleted") {
    update.$min.subscriptionCanceledAt = eventAt;
  }

  if (!Object.keys(update.$min).length) {
    delete update.$min;
  }

  if (!Object.keys(update.$set).length) {
    delete update.$set;
  }

  return update;
}

export async function recordTrialLifecycle(
  User,
  subscription,
  event,
) {
  const update = trialLifecycleUpdate(subscription, event);

  if (!Object.keys(update).length) {
    return;
  }

  const userId = subscription.metadata?.userId;

  const filter = /^[0-9a-f]{24}$/i.test(userId || "")
    ? { _id: userId }
    : { stripeSubscriptionId: subscription.id };

  // Keep the earliest recorded lifecycle dates.
  if (update.$min) {
    await User.updateOne(filter, {
      $min: update.$min,
    });
  }

  // Apply trial-end changes only from equally recent or newer events.
  if (update.$set) {
    await User.updateOne(
      {
        ...filter,
        $or: [
          {
            trialLifecycleEventAt: {
              $exists: false,
            },
          },
          {
            trialLifecycleEventAt: {
              $lte: update.$set.trialLifecycleEventAt,
            },
          },
        ],
      },
      {
        $set: update.$set,
      },
    );
  }
}