import { NextResponse } from "next/server";

const LEETCODE_QUERY = `
query getUserProfile($username: String!) {
  matchedUser(username: $username) {
    username
    submitStats: submitStatsGlobal {
      acSubmissionNum {
        difficulty
        count
      }
    }
    profile {
      ranking
    }
    userCalendar {
      streak
      totalActiveDays
    }
  }
}
`;

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  if (!username || !/^[A-Za-z0-9_-]{1,40}$/.test(username)) {
    return NextResponse.json({ error: "Invalid username" }, { status: 400 });
  }

  try {
    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: "https://leetcode.com",
      },
      body: JSON.stringify({
        query: LEETCODE_QUERY,
        variables: { username },
      }),
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: "LeetCode upstream unavailable" }, { status: 502 });
    }

    const json = await res.json();
    const user = json?.data?.matchedUser;
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const stats: Array<{ difficulty: string; count: number }> =
      user.submitStats?.acSubmissionNum || [];
    const getCount = (diff: string) =>
      stats.find((s) => s.difficulty === diff)?.count ?? 0;

    return NextResponse.json({
      username: user.username,
      total: getCount("All"),
      easy: getCount("Easy"),
      medium: getCount("Medium"),
      hard: getCount("Hard"),
      ranking: user.profile?.ranking ?? null,
      streak: user.userCalendar?.streak ?? 0,
      activeDays: user.userCalendar?.totalActiveDays ?? 0,
      live: true,
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch LeetCode stats" }, { status: 502 });
  }
}
