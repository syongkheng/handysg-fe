// Route tests live outside src/app/: Expo Router would treat any file there as a screen.
// Photos on a job: chosen while booking, managed while it's open, and seen by the handyman who holds it.
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { renderRouter } from "expo-router/testing-library";
import * as ImagePicker from "expo-image-picker";
import { ApiError, CLIENT_ERROR } from "@/api/ApiError";
import { authApi, type SavedAddress } from "@/api/auth";
import { handymanJobsApi } from "@/api/handymanJobs";
import { jobsApi, type JobOptions, type JobPhoto } from "@/api/jobs";
import { CONFIRM_ARM_MS } from "@/features/jobs/confirmArm";
import { availableJob, customerJob, handymanJob } from "@/test/jobFixtures";
import { resetWork, signInHandyman } from "@/test/workSetup";
import { appRoutes } from "./routes";

jest.mock("@/api/connectivity", () => ({ getConnectivity: jest.fn() }));
jest.mock("@/api/auth", () => jest.requireActual("@/test/authApiMock").authApiMockFactory());
jest.mock("@/api/handyman", () => ({ handymanApi: { applications: jest.fn(), apply: jest.fn(), earnings: jest.fn(() => new Promise(() => {})), summary: jest.fn(() => new Promise(() => {})) } }));
jest.mock("@/api/jobs", () => ({ ...jest.requireActual("@/api/jobs"), jobsApi: { list: jest.fn(), get: jest.fn(), options: jest.fn(), post: jest.fn(), addPhoto: jest.fn(), removePhoto: jest.fn() } }));
jest.mock("@/api/handymanJobs", () => jest.requireActual("@/test/handymanJobsMock").handymanJobsMockFactory());
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn(), getCameraPermissionsAsync: jest.fn(), PermissionStatus: { UNDETERMINED: "undetermined", GRANTED: "granted" }, UIImagePickerPreferredAssetRepresentationMode: { Compatible: "compatible" } }));
jest.mock("expo-file-system", () => ({
  File: class {
    size = 1000;
    uri: string;
    constructor(mockUri: string) {
      this.uri = mockUri;
    }
  },
}));
const auth = authApi as jest.Mocked<typeof authApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;
const work = handymanJobsApi as jest.Mocked<typeof handymanJobsApi>;
const library = ImagePicker.launchImageLibraryAsync as jest.Mock;
const camera = ImagePicker.launchCameraAsync as jest.Mock;
const cameraStatus = ImagePicker.getCameraPermissionsAsync as jest.Mock;
const cameraPermission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;

const OPTIONS: JobOptions = {
  callOutFeeCents: 100,
  currency: "SGD",
  timeSlots: [{ id: "EVENING", label: "3pm – 6pm" }],
  dates: [{ date: "2030-01-07", timeSlots: ["EVENING"] }],
  descriptionMin: 10,
  descriptionMax: 1000,
  maxPhotos: 3,
  photoMaxBytes: 10_485_760,
  urgentExpiryHours: 24,
  sameDayLeadMinutes: 60,
};
const HOME: SavedAddress = { id: "AdHome01", label: "Home", isDefault: true, postalCode: "560406", line1: "406 ANG MO KIO AVENUE 10" };

const asset = (n: number, over = {}) => ({ uri: `file:///p${n}.jpg`, fileName: `p${n}.jpg`, mimeType: "image/jpeg", fileSize: 5000, ...over });
const picked = (...assets: object[]) => library.mockResolvedValueOnce({ canceled: false, assets });
const photo = (id: string): JobPhoto => ({ id, url: `/files/${id}.sig`, mime: "image/jpeg", expiresInSeconds: 300 });
const withPhotos = (...ids: string[]) => customerJob({ photos: ids.map(photo), photoCount: ids.length });

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
/** "Add photo" asks where from; the library is the unchanged path. */
const addPhoto = async () => {
  await press("Add photo");
  await press("Choose from library");
};
const confirm = async (name: string) => {
  await waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled(), { timeout: CONFIRM_ARM_MS * 4 });
  await press(name);
};
const LOST = new ApiError(0, CLIENT_ERROR.timeout, "HandySG is taking too long to respond. Try again.");

beforeEach(async () => {
  await resetWork();
  await signInHandyman();
  Object.values(jobs).forEach((f) => f.mockReset());
  library.mockReset();
  camera.mockReset();
  cameraPermission.mockReset();
  cameraStatus.mockReset();
  auth.listAddresses.mockResolvedValue([HOME]);
  jobs.options.mockResolvedValue(OPTIONS);
  jobs.list.mockResolvedValue([]);
});

describe("booking with photos", () => {
  async function toReview() {
    await renderRouter(appRoutes, { initialUrl: "/book/plumber" });
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Leaking pipe" }));
    await press("Continue");
    await fireEvent.press(await screen.findByRole("radio", { name: "3pm – 6pm" }));
    await press("Continue");
    await screen.findByRole("header", { name: "Where?" });
    await press("Continue");
    await screen.findByRole("header", { name: "Check and confirm" });
  }

  it("posts the job first, then sends the photos one by one", async () => {
    await toReview();
    picked(asset(1), asset(2));
    await addPhoto();
    expect(library).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: true, selectionLimit: 3 }));
    expect(screen.getByRole("button", { name: "Open photo 2 of 2" })).toBeOnTheScreen();
    expect(jobs.addPhoto).not.toHaveBeenCalled();
    jobs.post.mockResolvedValue(customerJob());
    jobs.addPhoto.mockResolvedValueOnce(withPhotos("a")).mockResolvedValueOnce(withPhotos("a", "b"));
    await press("Find a plumber");
    expect(await screen.findByText("2 photos added.")).toBeOnTheScreen();
    expect(jobs.addPhoto).toHaveBeenCalledTimes(2);
  });

  it("can take a chosen photo out again, and leaves out one that's too large", async () => {
    await toReview();
    picked(asset(1), asset(2, { fileSize: 11_000_000 }));
    await addPhoto();
    expect(screen.getByText("That photo is too large. Please choose one of 10 MB or smaller.")).toBeOnTheScreen();
    await press("Open photo 1 of 1");
    await press("Remove photo");
    expect(screen.queryByRole("button", { name: /^Open photo/ })).toBeNull();
  });

  it("can't be closed while photos are being sent", async () => {
    await toReview();
    picked(asset(1));
    await addPhoto();
    jobs.post.mockResolvedValue(customerJob());
    let arrive: (job: ReturnType<typeof withPhotos>) => void = () => {};
    jobs.addPhoto.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await press("Find a plumber");
    expect(await screen.findByText("Adding photo 1 of 1")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    await act(async () => arrive(withPhotos("a")));
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });

  it("doesn't send a photo twice after a lost reply", async () => {
    await toReview();
    picked(asset(1), asset(2));
    await addPhoto();
    jobs.post.mockResolvedValue(customerJob());
    // The first arrived although its reply was lost; the second didn't, and there's no signal to ask.
    jobs.addPhoto.mockRejectedValueOnce(LOST).mockRejectedValueOnce(LOST);
    jobs.get.mockResolvedValueOnce(withPhotos("a")).mockRejectedValueOnce(LOST);
    await press("Find a plumber");
    expect(await screen.findByText("1 photo wasn’t added")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View job" })).toBeEnabled();
    // It turns out the second had arrived too: nothing more is sent.
    jobs.get.mockResolvedValue(withPhotos("a", "b"));
    await press("Try adding again");
    expect(await screen.findByText("2 photos added.")).toBeOnTheScreen();
    expect(jobs.addPhoto).toHaveBeenCalledTimes(2);
  });
});

describe("photos on the customer's job", () => {
  async function open(job = withPhotos("a")) {
    jobs.get.mockResolvedValue(job);
    await renderRouter(appRoutes, { initialUrl: "/job/Jb12abCD" });
    await screen.findByRole("header", { name: "Plumber job" });
  }

  it("adds one while the job is open", async () => {
    await open();
    picked(asset(2));
    jobs.addPhoto.mockResolvedValue(withPhotos("a", "b"));
    await fireEvent.press(await screen.findByRole("button", { name: "Add photo" }));
    await press("Choose from library");
    expect(await screen.findByRole("button", { name: "Open photo 2 of 2" })).toBeOnTheScreen();
    expect(jobs.addPhoto).toHaveBeenCalledWith("Jb12abCD", expect.anything(), "access-1");
  });

  describe("camera", () => {
    const takePhoto = async () => {
      await fireEvent.press(await screen.findByRole("button", { name: "Add photo" }));
      await press("Take a photo");
    };

    it("is only asked for once Take a photo is pressed", async () => {
      await open();
      await fireEvent.press(await screen.findByRole("button", { name: "Add photo" }));
      expect(screen.getByRole("button", { name: "Take a photo" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Choose from library" })).toBeOnTheScreen();
      expect(cameraPermission).not.toHaveBeenCalled();
    });

    it("only says the phone will ask when it never has", async () => {
      cameraStatus.mockResolvedValue({ status: "undetermined" });
      await open();
      await fireEvent.press(await screen.findByRole("button", { name: "Add photo" }));
      expect(await screen.findByText(/Your phone will ask to use the camera/)).toBeOnTheScreen();
      await press("Cancel");
      cameraStatus.mockResolvedValue({ status: "granted" });
      await fireEvent.press(screen.getByRole("button", { name: "Add photo" }));
      expect(await screen.findByText("Take a new photo, or choose one you already have.")).toBeOnTheScreen();
      expect(screen.queryByText(/Your phone will ask/)).toBeNull();
    });

    it("granted: sends the photo like a library one", async () => {
      await open();
      cameraPermission.mockResolvedValue({ granted: true, canAskAgain: true });
      camera.mockResolvedValue({ canceled: false, assets: [asset(2, { fileName: undefined })] });
      jobs.addPhoto.mockResolvedValue(withPhotos("a", "b"));
      await takePhoto();
      expect(await screen.findByRole("button", { name: "Open photo 2 of 2" })).toBeOnTheScreen();
      expect(camera).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ["images"] }));
      expect(camera.mock.calls[0][0]).not.toHaveProperty("exif");
      expect(library).not.toHaveBeenCalled();
      expect(jobs.addPhoto).toHaveBeenCalledTimes(1);
    });

    it("too large: left out with the same message", async () => {
      await open();
      cameraPermission.mockResolvedValue({ granted: true, canAskAgain: true });
      camera.mockResolvedValue({ canceled: false, assets: [asset(2, { fileSize: 11_000_000 })] });
      await takePhoto();
      expect(await screen.findByText("That photo is too large. Please choose one of 10 MB or smaller.")).toBeOnTheScreen();
      expect(jobs.addPhoto).not.toHaveBeenCalled();
    });

    it("denied: explains, offers to try again and the library, and opens nothing", async () => {
      await open();
      cameraPermission.mockResolvedValue({ granted: false, canAskAgain: true });
      await takePhoto();
      expect(await screen.findByText(/can’t use your camera without your OK/)).toBeOnTheScreen();
      expect(camera).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Take a photo" })).toBeOnTheScreen();
      picked(asset(3));
      jobs.addPhoto.mockResolvedValue(withPhotos("a", "b"));
      await press("Choose from library");
      expect(await screen.findByRole("button", { name: "Open photo 2 of 2" })).toBeOnTheScreen();
    });

    it("denied for good: points to Settings", async () => {
      const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
      await open();
      cameraPermission.mockResolvedValue({ granted: false, canAskAgain: false });
      await takePhoto();
      expect(await screen.findByText(/won’t ask again/)).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Take a photo" })).toBeNull();
      await press("Open Settings");
      expect(openSettings).toHaveBeenCalled();
      openSettings.mockRestore();
    });

    it("cancelled: nothing is sent", async () => {
      await open();
      cameraPermission.mockResolvedValue({ granted: true, canAskAgain: true });
      camera.mockResolvedValue({ canceled: true, assets: null });
      await takePhoto();
      await waitFor(() => expect(camera).toHaveBeenCalled());
      expect(jobs.addPhoto).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Add photo" })).toBeOnTheScreen();
    });

    it("a camera that won't open: says so and the library still works", async () => {
      await open();
      cameraPermission.mockResolvedValue({ granted: true, canAskAgain: true });
      camera.mockRejectedValue(new Error("no camera"));
      await takePhoto();
      expect(await screen.findByText(/Couldn’t open the camera/)).toBeOnTheScreen();
      expect(jobs.addPhoto).not.toHaveBeenCalled();
    });

    it("Cancel closes the choice without asking for anything", async () => {
      await open();
      await fireEvent.press(await screen.findByRole("button", { name: "Add photo" }));
      await press("Cancel");
      expect(cameraPermission).not.toHaveBeenCalled();
      expect(library).not.toHaveBeenCalled();
    });
  });

  it("removes one only after a confirmation", async () => {
    await open();
    jobs.removePhoto.mockResolvedValue(withPhotos());
    await press("Open photo 1 of 1");
    await press("Remove photo");
    expect(jobs.removePhoto).not.toHaveBeenCalled();
    await confirm("Yes, remove it");
    expect(jobs.removePhoto).toHaveBeenCalledWith("Jb12abCD", "a", "access-1");
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Open photo/ })).toBeNull());
  });

  it("only shows them once the job is accepted", async () => {
    await open(customerJob({ status: "ACCEPTED", photos: [photo("a")], photoCount: 1 }));
    await press("Job details");
    expect(screen.queryByRole("button", { name: "Add photo" })).toBeNull();
    await press("Open photo 1 of 1");
    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
    expect(screen.getByRole("header", { name: "Photo 1 of 1" })).toBeOnTheScreen();
  });

  it("asks for the job again when a link has run out", async () => {
    await open(customerJob({ status: "ACCEPTED", photos: [photo("a")], photoCount: 1 }));
    await press("Job details");
    const image = screen.getByLabelText("Photo 1");
    expect(image.props.source).toEqual({ uri: "http://api.test/files/a.sig" });
    jobs.get.mockResolvedValue(customerJob({ status: "ACCEPTED", photos: [{ ...photo("a"), url: "/files/new.sig" }], photoCount: 1 }));
    await fireEvent(image, "error");
    await waitFor(() => expect(screen.getByLabelText("Photo 1").props.source).toEqual({ uri: "http://api.test/files/new.sig" }));
  });
});

describe("photos for the handyman", () => {
  async function open() {
    await renderRouter(appRoutes, { initialUrl: "/work/Jb12abCD" });
    await screen.findByRole("header", { name: "Plumber job" });
  }

  it("only says how many before accepting", async () => {
    work.get.mockResolvedValue(handymanJob({ ...availableJob({ photoCount: 2 }), status: "OPEN", actions: ["ACCEPT"], customer: null, address: null }));
    await open();
    expect(screen.getByText("2 photos attached. You can see them after you accept.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Open photo/ })).toBeNull();
  });

  it("shows them on a job I hold", async () => {
    work.get.mockResolvedValue(handymanJob({ photoCount: 1, photos: [photo("a")] }));
    await open();
    await press("Open photo 1 of 1");
    expect(screen.queryByRole("button", { name: "Remove photo" })).toBeNull();
  });

  it("says they're hidden once marked done", async () => {
    work.get.mockResolvedValue(handymanJob({ status: "DONE", actions: [], address: null, customer: null, photoCount: 1 }));
    await open();
    expect(screen.getByText("The photos are hidden now you’ve marked the job done.")).toBeOnTheScreen();
  });
});
