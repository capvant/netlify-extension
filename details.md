Add a business funding page to your website. Your customers tell you what they need, then they compare funding options on Capvant. You see their requests in your Capvant partner account.

You need a Capvant account with access to the Partner API. Write to partners@capvant.com if you do not have one yet.

## Set it up

1. Install this extension for your team.
2. Open your project, go to **Project configuration**, then **Environment variables**.
3. Add `CAPVANT_PARTNER_KEY` with your Capvant partner key. Allow it for Builds and for Functions. A sandbox key is good for a first try.
4. Deploy your project again.

Your funding page is now at `/capvant/fund`. Put a link to it wherever it helps.

```html
<a href="/capvant/fund">See funding options</a>
```

![The funding page](/assets/fund-page.png)

## Good to know

- The page only appears in projects that have the key. Remove the key and deploy again to take the page away.
- Your key stays in your Netlify project. Your visitors never see it.
- The page asks for no names and no emails. The visitor checks everything on Capvant before a request is sent.
- One visitor can open the page 20 times a minute. The page counts towards the function usage of your Netlify plan and uses one of the rate limit rules of your project.

## Help

[Capvant docs](https://docs.capvant.com) · [Privacy policy](https://capvant.com/privacy-policy) · [Terms](https://capvant.com/terms-of-service) · partners@capvant.com
