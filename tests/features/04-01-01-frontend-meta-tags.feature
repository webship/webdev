Feature: Metatag output on the front end
  As a site visitor
  I want pages to expose canonical and core meta tags
  So that crawlers and browsers receive correct page metadata

  # Drupal 11.5's Standard profile denies the front page to an anonymous
  # visitor, and an access-denied page has no canonical link: check a page
  # the visitor can open.
  Scenario: The login page exposes a canonical link
    Given I am an anonymous user
    When I navigate to "/user/login"
    Then the page link rel "canonical" should exist

  Scenario: The front page exposes the Drupal generator meta tag
    Given I am an anonymous user
    When I navigate to "/"
    Then the page meta "name" "Generator" should exist
