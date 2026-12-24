# Shift timing, passenger behaviour and finances

[Five Stars, Please. · Pięć gwiazdek, proszę.](../README.md)

## Simulation

- The clock starts at 17:00. Search, deadheading, waiting, paid driving and rest all consume shift time. The clock moves when a decision is resolved. Each animated drive depicts the route already calculated by the model.
- Fares, demand, journey time, energy consumption, impatience and fatigue use six editable weather coefficients. The desk quote applies the fare coefficient once. The price is re-quoted using the same coefficient for a confirmed destination change. The rates are fictional.
- Operating earnings equal fares, tips and cancellation payments minus commission, energy costs, per-kilometre vehicle costs and optional rental. Fuel or electricity and wear apply to both paid and unpaid kilometres. Commission applies to gross fares. The hourly denominator includes all elapsed shift time. These are illustrative operating results before personal taxes.
- The weather comparison keeps the seed, origin, passenger pool and fictional city-event schedule. Indexed random streams independently drive passengers, demand, weather, events and reactions. Automatic replay applies decisions by phase and request index. It lists substitutions and recorded decisions that did not recur. A manual replay compares both changed weather and changed decisions.
- The environment uses illustrated street plates and vehicle silhouettes. Route timing is aggregated over each leg, and arrival deadlines allow ordinary safe choices only. This is a decision-driven simulation.
