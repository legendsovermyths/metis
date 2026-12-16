## Problem

<!-- PAGE 1 -->

02/10/2026, 12:30 Problem - 2002E - Codeforces

[Image: The top left features the logo for DELTIX, which consists of a blue and white geometric diamond-like shape followed by the word "DELTIX" in dark blue capital letters.]

Enter | Register [Image: A British flag icon and a Russian flag icon.]

### Navigation Bar
HOME TOP CATALOG CONTESTS GYM PROBLEMSET GROUPS RATING EDU API CALENDAR HELP [Image: A magnifying glass search icon.]

### Sub-Navigation Bar
PROBLEMS SUBMIT STATUS STANDINGS CUSTOM TEST

# E. Cosmic Rays
time limit per test: 2 seconds
memory limit per test: 512 megabytes

Given an array of integers $s_1, s_2, \dots, s_l$, every second, cosmic rays will cause all $s_i$ such that $i = 1$ or $s_i \neq s_{i-1}$ to be deleted simultaneously, and the remaining parts will be concatenated together in order to form the new array $s'_1, s'_2, \dots, s'_{l'}$.

Define the **strength** of an array as the number of seconds it takes to become empty.

You are given an array of integers compressed in the form of $n$ pairs that describe the array left to right. Each pair $(a_i, b_i)$ represents $a_i$ copies of $b_i$, i.e. $\underbrace{b_i, b_i, \dots, b_i}_{a_i \text{ times}}$.

[Image: A diagram showing the sequence $b_i, b_i, \dots, b_i$ with a bracket underneath labeled "$a_i$ times".]

For each $i = 1, 2, \dots, n$, please find the **strength** of the sequence described by the first $i$ pairs.

### Input
Each test contains multiple test cases. The first line contains the number of test cases $t$ ($1 \le t \le 10^4$). The description of the test cases follows.

The first line of each test case contains a single integer $n$ ($1 \le n \le 3 \cdot 10^5$) — the length of sequence $a$.

The next $n$ lines contain two integers each $a_i, b_i$ ($1 \le a_i \le 10^9, 0 \le b_i \le n$) — the pairs which describe the sequence.

It is guaranteed that the sum of all $n$ does not exceed $3 \cdot 10^5$.

It is guaranteed that for all $1 \le i < n$, $b_i \neq b_{i+1}$ holds.

### Output
For each test case, print one line containing $n$ integers — the answer for each prefix of pairs.

### Example
| input |
|:---|
| 4 |
| 4 |
| 2 0 |
| 1 1 |
| 3 0 |
| 5 1 |
| 6 |
| 4 6 |
| 1 3 |
| 4 6 |
| 4 0 |
| 7 6 |
| 6 3 |
| 7 |
| 9 0 |
| 7 1 |
| 5 0 |
| 7 1 |
| 9 0 |
| 1 1 |
| 2 0 |

---

**[Sidebar Content]**

**EPIC Institute of Technology Round August 2024 (Div. 1 + Div. 2)**
**Finished**

#### → Virtual participation
Virtual contest is a way to take part in past contest, as close as possible to participation on time. It is supported only ICPC mode for virtual contests. If you've seen these problems, a virtual contest is not for you - solve these problems in the archive. If you just want to solve some problem from a contest, a virtual contest is not for you - solve this problem in the archive. Never use someone else's code, read the tutorials or communicate with other person during a virtual contest.

[Button: Start virtual contest]

#### → Problem tags
brute force data structures dp *2300
No tag edit access

#### → Contest materials
* Announcement
* Tutorial (en)

---

https://codeforces.com/problemset/problem/2002/E 1/2

<!-- PAGE 2 -->

02/10/2026, 12:30 Problem - 2002E - Codeforces

### Example (continued)

| input (continued) |
|:---|
| 10 |
| 10 7 |
| 4 9 |
| 2 2 |
| 7 9 |
| 2 8 |
| 8 5 |
| 11 7 |
| 15 5 |
| 12 7 |
| 4 0 |

| output |
|:---|
| 2 2 4 5 |
| 4 4 7 7 10 10 |
| 9 9 9 9 9 9 10 |
| 10 10 10 10 10 10 12 15 15 15 |

### Note
In the first test case, for the prefix of length 4, the changes will be
$[0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 1] \rightarrow [0, 0, 0, 1, 1, 1, 1] \rightarrow [0, 0, 1, 1, 1] \rightarrow [0, 1, 1] \rightarrow [1] \rightarrow []$, so the array becomes empty after 5 seconds.

In the second test case, for the prefix of length 4, the changes will be
$[6, 6, 6, 6, 3, 6, 6, 6, 6, 0, 0, 0, 0] \rightarrow [6, 6, 6, 6, 6, 6, 0, 0, 0] \rightarrow [6, 6, 6, 6, 6, 0, 0] \rightarrow [6, 6, 6, 6, 0] \rightarrow [6, 6, 6] \rightarrow [6, 6] \rightarrow [6] \rightarrow []$, so the array becomes empty after 7 seconds.

---

Codeforces (c) Copyright 2010-2026 Mike Mirzayanov
The only programming contests Web 2.0 platform
Server time: Oct/02/2026 12:29:49 UTC+5.5 (g2).
Desktop version, switch to mobile version.
Privacy Policy | Terms and Conditions

Supported by
[Image: Telegram logo, a white paper plane on a blue circle.]

https://codeforces.com/problemset/problem/2002/E 2/2

## Solution

<!-- PAGE 1 -->

<!-- PAGE 1 -->

The problems asks for the answer for every prefix, which hints at an incremental solution.

To add a new pair to the current prefix, we need to somehow process the new block merging with old ones. Thus, we should use some structure to store the information on the last block over time.

Namely, we use a stack to keep track of all blocks that became the last. For each block, we keep two values: its color $c$ and its lifetime $l$ (the times it takes for the block to disappear).

When inserting a new block, we pop all blocks that would be shadowed by the current one (i.e. with lifetime shorter than the current block), and merging blocks with the same $a$. When merging two blocks with length $x$ and $z$, and the maximum lifetime of blocks between them is $y, y \le \min(x, z)$ should hold, and the new block will have lifetime $x + z - y$.

For more details, please refer to the solution code.

There also exists $O(n \log n)$ solutions using ordered sets or heaps.

Time complexity: $O(n)$.