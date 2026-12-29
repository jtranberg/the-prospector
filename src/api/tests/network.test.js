import mongoose from "mongoose";
import request from "supertest";
import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import app from "../app.js";
import Prospect from "../models/Prospect.js";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import getNetworkFollowModel from "../models/NetworkFollow.js";
import { getAuthConnection } from "../db/authDb.js";
import { setNetworkConnection } from "../db/networkDb.js";
import { createAuthToken } from "../lib/authTokens.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

let networkDb, Follow;
beforeAll(async () => {
  process.env.JWT_AUTH_SECRET ||= "network-test-only-secret";
  await connectTestDb();
  // A genuinely separate DB namespace in the isolated test instance.
  networkDb = mongoose.connection.useDb("prospector_network_test", { useCache: true });
  Follow = getNetworkFollowModel(networkDb);
  await Follow.createIndexes();
  setNetworkConnection(networkDb, true);
}, 120000);

beforeEach(async () => {
  setNetworkConnection(networkDb, true);
  await clearTestDb();
  await Follow.deleteMany({});
  const nowYear = new Date().getUTCFullYear();
  await Prospect.create([
    { eliteId:"1001", name:"Adult Fixture", source:"elite_prospects", dateOfBirth:`${nowYear-25}-01-01` },
    { eliteId:"1002", name:"Youth Fixture", source:"elite_prospects", dateOfBirth:`${nowYear-15}-01-01` },
    { eliteId:"1003", name:"Unknown Age", source:"elite_prospects" },
    { eliteId:"1004", name:"Submitted", source:"player_submission", profileOrigin:"player_submitted", profileVisibility:"members", dateOfBirth:`${nowYear-25}-01-01` },
  ]);
});
afterAll(async () => {
  setNetworkConnection(null, false);
  await disconnectTestDb();
});

async function actor({ status="active", admin=false } = {}) {
  const User = getUserModel(getAuthConnection());
  const Workspace = getWorkspaceModel(getAuthConnection());
  const uid = new mongoose.Types.ObjectId();
  const wid = new mongoose.Types.ObjectId();
  await Workspace.create({ _id:wid, name:"Network Fixture", slug:"net-"+wid, ownerId:uid, workspaceType:"FAN", members:[{userId:uid,role:"OWNER",status:"ACTIVE"}] });
  const user = await User.create({ _id:uid, email:uid+"@example.com", name:"Tester", passwordHash:"fixture", workspaceId:wid, subscriptionStatus:status, platformRole:admin?"ADMIN":"USER" });
  return { id:String(uid), token:createAuthToken(user) };
}
const auth = (req,who) => req.set("Authorization", "Bearer "+who.token);
const profile = "/api/network/athletes/1001";
describe("Prospector Network API", () => {
  it("requires active membership and blocks youth, unknown-age and submitted profiles", async () => {
    await request(app).get(profile).expect(401);
    const inactive = await actor({status:"inactive"});
    await auth(request(app).put(profile+"/follow"),inactive).expect(403);
    const member = await actor();
    for (const id of ["1002","1003","1004","9999","PLAYER-1"]) {
      await auth(request(app).put("/api/network/athletes/"+id+"/follow"),member).expect(404);
    }
    expect(await Follow.countDocuments()).toBe(0);
  });
  it("counts distinct accounts, never duplicate follows, and suppresses small aggregates", async () => {
    const first = await actor();
    const [a,b] = await Promise.all([
      auth(request(app).put(profile+"/follow"),first).send({ actorId:"spoofed" }),
      auth(request(app).put(profile+"/follow"),first),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body).toMatchObject({ following:true, reach:{count:null,display:"Under 5",milestone:"Genesis"} });
    expect(await Follow.countDocuments({actorId:first.id})).toBe(1);
    for(let i=0;i<4;i++) {
      const next=await actor();
      await auth(request(app).put(profile+"/follow"),next).expect(200);
    }
    const response=await auth(request(app).get(profile),first).expect(200);
    expect(response.body.reach.count).toBe(5);
    expect(response.body).not.toHaveProperty("actorId");
    expect(JSON.stringify(response.body)).not.toContain(first.id);
    expect(response.headers["cache-control"]).toContain("no-store");
    await auth(request(app).delete(profile+"/follow"),first).expect(200);
    const last=await auth(request(app).get(profile),first).expect(200);
    expect(last.body.following).toBe(false);
    expect(last.body.reach.count).toBeNull();
  });
  it("allows removal after a subscription expires", async () => {
    const member=await actor();
    await auth(request(app).put(profile+"/follow"),member).expect(200);
    await getUserModel(getAuthConnection()).findByIdAndUpdate(member.id,{subscriptionStatus:"inactive"});
    await auth(request(app).delete(profile+"/follow"),member).expect(200);
    expect(await Follow.countDocuments({actorId:member.id})).toBe(0);
  });
  it("removes network records during account data deletion", async () => {
    const member=await actor();
    await auth(request(app).put(profile+"/follow"),member).expect(200);
    await auth(request(app).delete("/api/auth/delete-my-data"),member).expect(200);
    expect(await Follow.countDocuments({actorId:member.id})).toBe(0);
  });
  it("honors staff-verified opt-out and deletes existing follows", async () => {
    const member=await actor(), admin=await actor({admin:true});
    await auth(request(app).put(profile+"/follow"),member).expect(200);
    await auth(request(app).post(profile+"/opt-out"),member).expect(403);
    await auth(request(app).post(profile+"/opt-out"),admin).expect(200);
    expect(await Follow.countDocuments({athleteId:"1001"})).toBe(0);
    await auth(request(app).get(profile),member).expect(404);
    await auth(request(app).put(profile+"/follow"),member).expect(404);
  });
  it("network outage degrades only the network feature", async () => {
    const member=await actor();
    setNetworkConnection(null,true);
    await auth(request(app).get(profile),member).expect(503);
    const health=await request(app).get("/api/health").expect(200);
    expect(health.body.networkDatabase).toBe("Unavailable");
  });
});
