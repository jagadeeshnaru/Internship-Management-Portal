import WebsiteConfig from "../models/WebsiteConfig.js";

const defaultShowLandingPage = () => process.env.LANDING_PAGE_ENABLED !== "false";

const getOrCreateWebsiteConfig = async () => {
  let config = await WebsiteConfig.findOne({ key: "website" });

  if (!config) {
    config = await WebsiteConfig.create({
      key: "website",
      showLandingPage: defaultShowLandingPage()
    });
  }

  return config;
};

export const getWebsiteConfig = async (_req, res, next) => {
  try {
    const config = await getOrCreateWebsiteConfig();
    res.json({ config });
  } catch (error) {
    next(error);
  }
};

export const updateWebsiteConfig = async (req, res, next) => {
  try {
    const config = await WebsiteConfig.findOneAndUpdate(
      { key: "website" },
      {
        showLandingPage: Boolean(req.body.showLandingPage),
        updatedBy: req.user._id
      },
      { new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json({ config });
  } catch (error) {
    next(error);
  }
};
