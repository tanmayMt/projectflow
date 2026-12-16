import {
  Link as RouterLink,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams as useRouterSearchParams,
  type LinkProps,
} from "react-router-dom";

type AppLinkProps = Omit<LinkProps, "to"> & { href: string };

export function Link({ href, ...props }: AppLinkProps) {
  return <RouterLink to={href} {...props} />;
}

export function usePathname() {
  return useLocation().pathname;
}

export function useRouter() {
  const navigate = useNavigate();
  return {
    push: (href: string) => navigate(href),
    replace: (href: string) => navigate(href, { replace: true }),
    refresh: () => undefined,
  };
}

export function useSearchParams() {
  const [params] = useRouterSearchParams();
  return params;
}

export { useParams };
