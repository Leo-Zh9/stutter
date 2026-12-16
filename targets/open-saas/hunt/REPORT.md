# stutter hunt: wasp-lang/open-saas @ wasp-v0.26-template (5bcfcd9), Wasp 0.26.2

Generated 2026-12-16T01:14:19Z. Trace: 19 requests. Pre-flight: every recorded webhook delivery got 2xx.

| Fault type | Schedules | Fired | Not fired | Diverged | Nondetermined | Changed the final state | No-op passes |
|---|---|---|---|---|---|---|---|
| concurrent | 19 | 19 | 0 | 0 | 0 | 0 | 0 |
| crash | 38 | 38 | 0 | 0 | 0 | 14 | 0 |
| lost | 19 | 19 | 0 | 0 | 0 | 0 | 0 |
| reorder | 32 | 32 | 0 | 0 | 0 | 10 | 1 |

No-op reorder pairs (dropping both events leaves the state unchanged, so their pass says nothing about ordering): 1.

## Effects: 20 distinct end-state changes

1. Findings [1]:

```
+ ProcessedWebhookEvent {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0000"}
```

2. Findings [2]:

```
+ User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":"deleted","username":null}
```

3. Findings [3]:

```

```

4. Findings [4]:

```
+ ProcessedWebhookEvent {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0008"}
```

5. Findings [5]:

```
+ User {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

6. Findings [6]:

```
+ ProcessedWebhookEvent {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0010"}
```

7. Findings [7]:

```
+ User {"credits":3,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":3,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

8. Findings [8]:

```
+ ProcessedWebhookEvent {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0012"}
```

9. Findings [9]:

```
+ User {"credits":3,"email":"team4@example.test","id":"user_team4","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team4","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":3,"email":"team4@example.test","id":"user_team4","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team4","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

10. Findings [10]:

```
+ ProcessedWebhookEvent {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0014"}
```

11. Findings [11]:

```
+ User {"credits":3,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":3,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

12. Findings [12]:

```
+ User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
```

13. Findings [13]:

```
+ User {"credits":3,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":13,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
```

14. Findings [14]:

```
+ User {"credits":3,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User {"credits":13,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
```

15. Findings [15 17 20]:

```
+ User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

16. Findings [16]:

```
+ User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"past_due","username":null}
- User {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

17. Findings [18 24]:

```
+ User {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"hobby","subscriptionStatus":"cancel_at_period_end","username":null}
- User {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

18. Findings [19]:

```
+ User {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"deleted","username":null}
- User {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

19. Findings [21 23]:

```
+ User {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

20. Findings [22]:

```
+ User {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"past_due","username":null}
- User {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

## Findings: 24 distinct minimal reproductions

### Finding 1

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#0@commit1).

```
#0 webhook customer.subscription.created evt_0000 customer=cus_team1 id=sub_one_a status=trialing
fault crash(#0@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #0

State diff (+ only in the faulted run, - only in the in-order run):

```
+ ProcessedWebhookEvent x1 {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0000"}
```

Repro: `finding-1/repro.sh`

### Finding 2

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#4@commit1).

```
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
fault crash(#4@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #4

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":"deleted","username":null}
```

Repro: `finding-2/repro.sh`

### Finding 3

Reproduced in 8 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#5@commit1).

```
#5 webhook customer.subscription.created evt_0005 customer=cus_team2 id=sub_two_a status=active
fault crash(#5@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #5

State diff (+ only in the faulted run, - only in the in-order run):

```
```

Repro: `finding-3/repro.sh`

### Finding 4

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#8@commit1).

```
#8 webhook customer.subscription.created evt_0008 customer=cus_team2 id=sub_two_b status=active
fault crash(#8@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #8

State diff (+ only in the faulted run, - only in the in-order run):

```
+ ProcessedWebhookEvent x1 {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0008"}
```

Repro: `finding-4/repro.sh`

### Finding 5

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#9@commit1).

```
#9 webhook customer.subscription.updated evt_0009 customer=cus_team2 id=sub_two_b status=active
fault crash(#9@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #9

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

Repro: `finding-5/repro.sh`

### Finding 6

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#10@commit1).

```
#10 webhook customer.subscription.created evt_0010 customer=cus_team3 id=sub_three_a status=active
fault crash(#10@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #10

State diff (+ only in the faulted run, - only in the in-order run):

```
+ ProcessedWebhookEvent x1 {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0010"}
```

Repro: `finding-6/repro.sh`

### Finding 7

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#11@commit1).

```
#11 webhook customer.subscription.updated evt_0011 customer=cus_team3 id=sub_three_a status=active
fault crash(#11@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #11

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":3,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

Repro: `finding-7/repro.sh`

### Finding 8

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#12@commit1).

```
#12 webhook customer.subscription.created evt_0012 customer=cus_team4 id=sub_four_a status=trialing
fault crash(#12@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #12

State diff (+ only in the faulted run, - only in the in-order run):

```
+ ProcessedWebhookEvent x1 {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0012"}
```

Repro: `finding-8/repro.sh`

### Finding 9

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#13@commit1).

```
#13 webhook customer.subscription.updated evt_0013 customer=cus_team4 id=sub_four_a status=unpaid
fault crash(#13@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #13

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team4@example.test","id":"user_team4","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team4","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":3,"email":"team4@example.test","id":"user_team4","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team4","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-9/repro.sh`

### Finding 10

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#14@commit1).

```
#14 webhook customer.subscription.created evt_0014 customer=cus_team5 id=sub_five_a status=trialing
fault crash(#14@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #14

State diff (+ only in the faulted run, - only in the in-order run):

```
+ ProcessedWebhookEvent x1 {"eventType":"customer.subscription.created","paymentProcessorEventId":"evt_0014"}
```

Repro: `finding-10/repro.sh`

### Finding 11

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#15@commit1).

```
#15 webhook customer.subscription.updated evt_0015 customer=cus_team5 id=sub_five_a status=active
fault crash(#15@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #15

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":3,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

Repro: `finding-11/repro.sh`

### Finding 12

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#16@commit1).

```
#16 webhook invoice.paid evt_inv_1 customer=cus_team1 id=in_credits_1 status=paid
fault crash(#16@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #16

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
```

Repro: `finding-12/repro.sh`

### Finding 13

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#17@commit1).

```
#17 webhook invoice.paid evt_inv_2 customer=cus_team3 id=in_credits_3 status=paid
fault crash(#17@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #17

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":13,"email":"team3@example.test","id":"user_team3","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team3","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
```

Repro: `finding-13/repro.sh`

### Finding 14

Reproduced in 9 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) -1 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: crash(#18@commit1).

```
#18 webhook invoice.paid evt_inv_3 customer=cus_team5 id=in_credits_5 status=paid
fault crash(#18@commit1)
```

Delivery order: send, kill the service after its commit 1, restart, resend #18

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
- User x1 {"credits":13,"email":"team5@example.test","id":"user_team5","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team5","subscriptionPlan":null,"subscriptionStatus":null,"username":null}
```

Repro: `finding-14/repro.sh`

### Finding 15

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#1,#4).

```
#1 webhook customer.subscription.updated evt_0001 customer=cus_team1 id=sub_one_a status=active
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
fault reorder(#1,#4)
```

Delivery order: send #4, send #1

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-15/repro.sh`

### Finding 16

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#2,#4).

```
#2 webhook customer.subscription.updated evt_0002 customer=cus_team1 id=sub_one_a status=past_due
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
fault reorder(#2,#4)
```

Delivery order: send #4, send #2

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"past_due","username":null}
- User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-16/repro.sh`

### Finding 17

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#3,#4).

```
#3 webhook customer.subscription.updated evt_0003 customer=cus_team1 id=sub_one_a status=active
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
fault reorder(#3,#4)
```

Delivery order: send #4, send #3

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-17/repro.sh`

### Finding 18

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#6,#9).

```
#6 webhook customer.subscription.updated evt_0006 customer=cus_team2 id=sub_two_a status=active
#9 webhook customer.subscription.updated evt_0009 customer=cus_team2 id=sub_two_b status=active
fault reorder(#6,#9)
```

Delivery order: send #9, send #6

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"hobby","subscriptionStatus":"cancel_at_period_end","username":null}
- User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

Repro: `finding-18/repro.sh`

### Finding 19

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#7,#9).

```
#7 webhook customer.subscription.deleted evt_0007 customer=cus_team2 id=sub_two_a status=canceled
#9 webhook customer.subscription.updated evt_0009 customer=cus_team2 id=sub_two_b status=active
fault reorder(#7,#9)
```

Delivery order: send #9, send #7

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"deleted","username":null}
- User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

Repro: `finding-19/repro.sh`

### Finding 20

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#0,#4).

```
#0 webhook customer.subscription.created evt_0000 customer=cus_team1 id=sub_one_a status=trialing
#1 webhook customer.subscription.updated evt_0001 customer=cus_team1 id=sub_one_a status=active
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
fault reorder(#0,#4)
```

Delivery order: send #4, send #1, send #0

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User x1 {"credits":3,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-20/repro.sh`

### Finding 21

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#1,#16).

```
#1 webhook customer.subscription.updated evt_0001 customer=cus_team1 id=sub_one_a status=active
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
#16 webhook invoice.paid evt_inv_1 customer=cus_team1 id=in_credits_1 status=paid
fault reorder(#1,#16)
```

Delivery order: send #16, send #4, send #1

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-21/repro.sh`

### Finding 22

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#2,#16).

```
#2 webhook customer.subscription.updated evt_0002 customer=cus_team1 id=sub_one_a status=past_due
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
#16 webhook invoice.paid evt_inv_1 customer=cus_team1 id=in_credits_1 status=paid
fault reorder(#2,#16)
```

Delivery order: send #16, send #4, send #2

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"past_due","username":null}
- User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-22/repro.sh`

### Finding 23

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#3,#16).

```
#3 webhook customer.subscription.updated evt_0003 customer=cus_team1 id=sub_one_a status=active
#4 webhook customer.subscription.deleted evt_0004 customer=cus_team1 id=sub_one_a status=canceled
#16 webhook invoice.paid evt_inv_1 customer=cus_team1 id=in_credits_1 status=paid
fault reorder(#3,#16)
```

Delivery order: send #16, send #4, send #3

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"active","username":null}
- User x1 {"credits":13,"email":"team1@example.test","id":"user_team1","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team1","subscriptionPlan":"hobby","subscriptionStatus":"deleted","username":null}
```

Repro: `finding-23/repro.sh`

### Finding 24

Reproduced in 10 of 10 fresh replays and by repro.sh (curl, fresh databases; -1 = needs the wire proxy (crash or held commit), not scriptable) 10 of 10 times; 1-minimal: true (0 single removals could not fire and count as passing). Reached from 1 single-fault schedules: reorder(#5,#9).

```
#5 webhook customer.subscription.created evt_0005 customer=cus_team2 id=sub_two_a status=active
#6 webhook customer.subscription.updated evt_0006 customer=cus_team2 id=sub_two_a status=active
#9 webhook customer.subscription.updated evt_0009 customer=cus_team2 id=sub_two_b status=active
fault reorder(#5,#9)
```

Delivery order: send #9, send #6, send #5

State diff (+ only in the faulted run, - only in the in-order run):

```
+ User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"hobby","subscriptionStatus":"cancel_at_period_end","username":null}
- User x1 {"credits":3,"email":"team2@example.test","id":"user_team2","isAdmin":false,"lemonSqueezyCustomerPortalUrl":null,"paymentProcessorUserId":"cus_team2","subscriptionPlan":"pro","subscriptionStatus":"active","username":null}
```

Repro: `finding-24/repro.sh`

Hunt time: 696 s.
